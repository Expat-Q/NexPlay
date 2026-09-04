// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";

/**
 * @title TournamentPrizeEscrow
 * @dev Halal-compliant, non-custodial sponsored tournament prize escrow for Base & EVM Chains.
 *      - Sponsors/Founders deposit the prize pool (Native ETH, Any ERC20 token, or Any ERC721 NFT)
 *      - Players participate purely based on skill (NO entry betting/wagering)
 *      - Contract distributes the prize trustlessly to top finishers without platform custody
 *      - Hardened with Pull-Payment fallback and Anti-Front-Running Cancellation Protection
 */
contract TournamentPrizeEscrow is Ownable, ReentrancyGuard, IERC721Receiver {
    using SafeERC20 for IERC20;

    enum TournamentStatus { CREATED, ACTIVE, SETTLED, CANCELLED }

    struct Tournament {
        bytes32 tournamentId;
        address sponsor;
        address tokenAddress; // address(0) for native ETH, ERC20 address, or ERC721 NFT address
        uint256 prizeAmount;
        uint256 tokenId;      // ERC-721 Token ID if NFT prize
        bool isNft;           // True if prize is ERC-721 NFT
        uint256 createdAt;
        TournamentStatus status;
    }

    mapping(bytes32 => Tournament) public tournaments;
    address public refereeOracle;

    // Pull-Payment Vault for failed direct ETH / ERC20 transfers (DoS prevention)
    mapping(address => uint256) public pendingWithdrawalsETH;
    mapping(address => mapping(address => uint256)) public pendingWithdrawalsERC20; // token => account => amount

    // Inactivity timeout before sponsor can cancel an active tournament without oracle resolution
    uint256 public constant SPONSOR_CANCEL_TIMEOUT = 7 days;

    event TournamentFunded(
        bytes32 indexed tournamentId,
        address indexed sponsor,
        address tokenAddress,
        uint256 prizeAmount
    );

    event TournamentNFTFunded(
        bytes32 indexed tournamentId,
        address indexed sponsor,
        address indexed nftContract,
        uint256 tokenId
    );

    event TournamentSettled(
        bytes32 indexed tournamentId,
        address[] winners,
        uint256[] payouts
    );

    event TournamentNFTSettled(
        bytes32 indexed tournamentId,
        address indexed winner,
        address indexed nftContract,
        uint256 tokenId
    );

    event TournamentCancelled(
        bytes32 indexed tournamentId,
        address indexed sponsor,
        uint256 refundedAmount
    );

    event TournamentNFTCancelled(
        bytes32 indexed tournamentId,
        address indexed sponsor,
        address indexed nftContract,
        uint256 tokenId
    );

    event PrizeCreditedForWithdrawal(
        bytes32 indexed tournamentId,
        address indexed winner,
        address tokenAddress,
        uint256 amount
    );

    event PrizeWithdrawn(
        address indexed recipient,
        address indexed tokenAddress,
        uint256 amount
    );

    event SurplusRefunded(
        bytes32 indexed tournamentId,
        address indexed sponsor,
        uint256 amount
    );

    constructor(address _refereeOracle) {
        refereeOracle = _refereeOracle != address(0) ? _refereeOracle : msg.sender;
    }

    function onERC721Received(
        address,
        address,
        uint256,
        bytes calldata
    ) external pure override returns (bytes4) {
        return this.onERC721Received.selector;
    }

    function setRefereeOracle(address _newOracle) external onlyOwner {
        require(_newOracle != address(0), "Invalid oracle");
        refereeOracle = _newOracle;
    }

    /**
     * @notice Sponsor funds a tournament with native ETH (Base / Ethereum / Arbitrum)
     */
    function fundTournamentETH(bytes32 _tournamentId) external payable nonReentrant {
        require(msg.value > 0, "Must send ETH");
        require(tournaments[_tournamentId].sponsor == address(0), "Already created");

        tournaments[_tournamentId] = Tournament({
            tournamentId: _tournamentId,
            sponsor: msg.sender,
            tokenAddress: address(0),
            prizeAmount: msg.value,
            tokenId: 0,
            isNft: false,
            createdAt: block.timestamp,
            status: TournamentStatus.ACTIVE
        });

        emit TournamentFunded(_tournamentId, msg.sender, address(0), msg.value);
    }

    /**
     * @notice Sponsor funds a tournament with ANY ERC20 token (USDC, USDT, DEGEN, BRETT, custom tokens)
     */
    function fundTournamentERC20(
        bytes32 _tournamentId,
        address _tokenAddress,
        uint256 _prizeAmount
    ) external nonReentrant {
        require(_tokenAddress != address(0), "Invalid token");
        require(_prizeAmount > 0, "Prize must be > 0");
        require(tournaments[_tournamentId].sponsor == address(0), "Already created");

        uint256 balanceBefore = IERC20(_tokenAddress).balanceOf(address(this));
        IERC20(_tokenAddress).safeTransferFrom(msg.sender, address(this), _prizeAmount);
        uint256 actualReceived = IERC20(_tokenAddress).balanceOf(address(this)) - balanceBefore;
        require(actualReceived > 0, "No tokens received");

        tournaments[_tournamentId] = Tournament({
            tournamentId: _tournamentId,
            sponsor: msg.sender,
            tokenAddress: _tokenAddress,
            prizeAmount: actualReceived,
            tokenId: 0,
            isNft: false,
            createdAt: block.timestamp,
            status: TournamentStatus.ACTIVE
        });

        emit TournamentFunded(_tournamentId, msg.sender, _tokenAddress, actualReceived);
    }

    /**
     * @notice Sponsor funds a tournament with a pure onchain ERC721 NFT prize
     */
    function fundTournamentNFT(
        bytes32 _tournamentId,
        address _nftContract,
        uint256 _tokenId
    ) external nonReentrant {
        require(_nftContract != address(0), "Invalid NFT contract");
        require(tournaments[_tournamentId].sponsor == address(0), "Already created");

        IERC721(_nftContract).safeTransferFrom(msg.sender, address(this), _tokenId);

        tournaments[_tournamentId] = Tournament({
            tournamentId: _tournamentId,
            sponsor: msg.sender,
            tokenAddress: _nftContract,
            prizeAmount: 1,
            tokenId: _tokenId,
            isNft: true,
            createdAt: block.timestamp,
            status: TournamentStatus.ACTIVE
        });

        emit TournamentNFTFunded(_tournamentId, msg.sender, _nftContract, _tokenId);
    }

    /**
     * @notice Settle ETH / ERC20 tournament and distribute prize pool to verified winners
     * @dev Includes resilient DoS fallback (credits pending withdrawal if push transfer fails) and surplus refund
     */
    function settleTournament(
        bytes32 _tournamentId,
        address[] calldata _winners,
        uint256[] calldata _payouts
    ) external nonReentrant {
        require(msg.sender == refereeOracle || msg.sender == owner(), "Unauthorized referee");
        Tournament storage t = tournaments[_tournamentId];
        require(t.status == TournamentStatus.ACTIVE, "Not active");
        require(!t.isNft, "Use settleTournamentNFT for NFT prizes");
        require(_winners.length == _payouts.length, "Arrays length mismatch");
        require(_winners.length > 0, "No winners specified");

        uint256 totalPayout = 0;
        for (uint256 i = 0; i < _payouts.length; i++) {
            totalPayout += _payouts[i];
        }
        require(totalPayout <= t.prizeAmount, "Payout exceeds prize amount");

        t.status = TournamentStatus.SETTLED;

        if (t.tokenAddress == address(0)) {
            for (uint256 i = 0; i < _winners.length; i++) {
                if (_payouts[i] > 0) {
                    (bool sent, ) = _winners[i].call{value: _payouts[i]}("");
                    if (!sent) {
                        // DoS Protection: If recipient contract reverts on ETH receipt, credit to pull-vault
                        pendingWithdrawalsETH[_winners[i]] += _payouts[i];
                        emit PrizeCreditedForWithdrawal(_tournamentId, _winners[i], address(0), _payouts[i]);
                    }
                }
            }
        } else {
            for (uint256 i = 0; i < _winners.length; i++) {
                if (_payouts[i] > 0) {
                    try IERC20(t.tokenAddress).transfer(_winners[i], _payouts[i]) returns (bool success) {
                        if (!success) {
                            pendingWithdrawalsERC20[t.tokenAddress][_winners[i]] += _payouts[i];
                            emit PrizeCreditedForWithdrawal(_tournamentId, _winners[i], t.tokenAddress, _payouts[i]);
                        }
                    } catch {
                        pendingWithdrawalsERC20[t.tokenAddress][_winners[i]] += _payouts[i];
                        emit PrizeCreditedForWithdrawal(_tournamentId, _winners[i], t.tokenAddress, _payouts[i]);
                    }
                }
            }
        }

        // Refund any unclaimed surplus/dust back to sponsor
        uint256 surplus = t.prizeAmount - totalPayout;
        if (surplus > 0) {
            if (t.tokenAddress == address(0)) {
                (bool surplusSent, ) = t.sponsor.call{value: surplus}("");
                if (!surplusSent) {
                    pendingWithdrawalsETH[t.sponsor] += surplus;
                }
            } else {
                try IERC20(t.tokenAddress).transfer(t.sponsor, surplus) returns (bool surplusSuccess) {
                    if (!surplusSuccess) {
                        pendingWithdrawalsERC20[t.tokenAddress][t.sponsor] += surplus;
                    }
                } catch {
                    pendingWithdrawalsERC20[t.tokenAddress][t.sponsor] += surplus;
                }
            }
            emit SurplusRefunded(_tournamentId, t.sponsor, surplus);
        }

        emit TournamentSettled(_tournamentId, _winners, _payouts);
    }

    /**
     * @notice Settle NFT tournament and transfer the escrowed ERC721 NFT to the championship winner
     */
    function settleTournamentNFT(
        bytes32 _tournamentId,
        address _winner
    ) external nonReentrant {
        require(msg.sender == refereeOracle || msg.sender == owner(), "Unauthorized referee");
        Tournament storage t = tournaments[_tournamentId];
        require(t.status == TournamentStatus.ACTIVE, "Not active");
        require(t.isNft, "Not an NFT tournament");
        require(_winner != address(0), "Invalid winner address");

        t.status = TournamentStatus.SETTLED;

        IERC721(t.tokenAddress).safeTransferFrom(address(this), _winner, t.tokenId);

        emit TournamentNFTSettled(_tournamentId, _winner, t.tokenAddress, t.tokenId);
    }

    /**
     * @notice Cancel tournament and refund 100% (ETH, ERC20, or NFT) to sponsor
     * @dev Anti-front-running: Sponsor can only cancel before setup window (30m) or after SPONSOR_CANCEL_TIMEOUT (7d)
     */
    function cancelTournament(bytes32 _tournamentId) external nonReentrant {
        Tournament storage t = tournaments[_tournamentId];
        require(t.status == TournamentStatus.ACTIVE, "Not active");

        if (msg.sender != owner()) {
            require(msg.sender == t.sponsor, "Unauthorized");
            // Sponsor can cancel within 30 minutes of creation (if no matches started) OR after 7 days if abandoned
            bool isSetupWindow = block.timestamp <= t.createdAt + 30 minutes;
            bool isTimedOut = block.timestamp >= t.createdAt + SPONSOR_CANCEL_TIMEOUT;
            require(isSetupWindow || isTimedOut, "Cancellation locked while tournament is active");
        }

        t.status = TournamentStatus.CANCELLED;

        if (t.isNft) {
            IERC721(t.tokenAddress).safeTransferFrom(address(this), t.sponsor, t.tokenId);
            emit TournamentNFTCancelled(_tournamentId, t.sponsor, t.tokenAddress, t.tokenId);
        } else if (t.tokenAddress == address(0)) {
            uint256 refundAmount = t.prizeAmount;
            (bool sent, ) = t.sponsor.call{value: refundAmount}("");
            if (!sent) {
                pendingWithdrawalsETH[t.sponsor] += refundAmount;
            }
            emit TournamentCancelled(_tournamentId, t.sponsor, refundAmount);
        } else {
            uint256 refundAmount = t.prizeAmount;
            IERC20(t.tokenAddress).safeTransfer(t.sponsor, refundAmount);
            emit TournamentCancelled(_tournamentId, t.sponsor, refundAmount);
        }
    }

    /**
     * @notice Pull-Payment claim for pending ETH prizes (for smart accounts / failed push transfers)
     */
    function withdrawPendingPrizeETH() external nonReentrant {
        uint256 amount = pendingWithdrawalsETH[msg.sender];
        require(amount > 0, "No pending ETH");

        pendingWithdrawalsETH[msg.sender] = 0;
        (bool sent, ) = msg.sender.call{value: amount}("");
        require(sent, "Withdrawal transfer failed");

        emit PrizeWithdrawn(msg.sender, address(0), amount);
    }

    /**
     * @notice Pull-Payment claim for pending ERC20 prizes
     */
    function withdrawPendingPrizeERC20(address _tokenAddress) external nonReentrant {
        require(_tokenAddress != address(0), "Invalid token");
        uint256 amount = pendingWithdrawalsERC20[_tokenAddress][msg.sender];
        require(amount > 0, "No pending tokens");

        pendingWithdrawalsERC20[_tokenAddress][msg.sender] = 0;
        IERC20(_tokenAddress).safeTransfer(msg.sender, amount);

        emit PrizeWithdrawn(msg.sender, _tokenAddress, amount);
    }
}
