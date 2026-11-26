// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";

/**
 * @title TournamentPrizeEscrow (OKX X Layer zkEVM)
 * @dev Halal-compliant (Ju'ala), non-custodial esports prize escrow deployed on OKX X Layer (Chains 195/196).
 *      - Zero P2P wagering: 100% sponsored prize pools (in native OKB or USDT/ERC-20).
 *      - Deducts verified 2.5% protocol take-rate upon tournament settlement.
 *      - Multi-format settlement: single-elimination brackets and 7-day leaderboard sprints.
 *      - Sponsor cancellation with 100% refund if minimum participants are not met,
 *        during the initial 30-minute setup window, or after 7 days timeout.
 *      - Protected by pull-payment fallback against griefing or recipient revert attacks.
 */
contract TournamentPrizeEscrow is Ownable, ReentrancyGuard, IERC721Receiver {
    using SafeERC20 for IERC20;

    enum TournamentStatus { CREATED, ACTIVE, SETTLED, CANCELLED }

    struct Tournament {
        bytes32 tournamentId;
        address sponsor;
        address tokenAddress; // address(0) for native OKB, or ERC20 (e.g. USDT)
        uint256 prizeAmount;
        uint256 minParticipants;
        uint256 registeredParticipants;
        uint256 tokenId;      // ERC-721 Token ID if NFT prize
        bool isNft;           // True if prize is ERC-721 NFT
        uint256 createdAt;
        TournamentStatus status;
    }

    uint256 public constant PROTOCOL_FEE_BPS = 250; // 2.5% protocol take-rate
    uint256 public constant BPS_DENOMINATOR = 10000;
    uint256 public constant SPONSOR_CANCEL_TIMEOUT = 7 days;
    uint256 public constant SETUP_CANCEL_WINDOW = 30 minutes;

    address public protocolTreasury;
    address public refereeOracle;
    address public circuitVerifier;

    mapping(bytes32 => Tournament) public tournaments;
    mapping(address => uint256) public pendingWithdrawalsOKB;
    mapping(address => mapping(address => uint256)) public pendingWithdrawalsERC20;

    event TournamentFunded(
        bytes32 indexed tournamentId,
        address indexed sponsor,
        address tokenAddress,
        uint256 prizeAmount
    );

    event TournamentSettled(
        bytes32 indexed tournamentId,
        address[] winners,
        uint256[] payouts,
        uint256 protocolFee
    );

    event TournamentCancelled(
        bytes32 indexed tournamentId,
        address indexed sponsor,
        uint256 refundedAmount
    );

    event ParticipantsUpdated(
        bytes32 indexed tournamentId,
        uint256 newCount
    );

    event TreasuryFeePaid(
        bytes32 indexed tournamentId,
        address indexed treasury,
        address indexed tokenAddress,
        uint256 feeAmount
    );

    event PrizeCreditedForWithdrawal(
        bytes32 indexed tournamentId,
        address indexed recipient,
        address tokenAddress,
        uint256 amount
    );

    event PrizeWithdrawn(
        address indexed recipient,
        address indexed tokenAddress,
        uint256 amount
    );

    event ProtocolTreasuryUpdated(address indexed oldTreasury, address indexed newTreasury);
    event RefereeOracleUpdated(address indexed oldOracle, address indexed newOracle);
    event CircuitVerifierUpdated(address indexed oldVerifier, address indexed newVerifier);

    constructor(address _treasury, address _oracle) {
        require(_treasury != address(0), "Invalid treasury");
        require(_oracle != address(0), "Invalid oracle");
        protocolTreasury = _treasury;
        refereeOracle = _oracle;
    }

    function setProtocolTreasury(address _treasury) external onlyOwner {
        require(_treasury != address(0), "Invalid treasury");
        emit ProtocolTreasuryUpdated(protocolTreasury, _treasury);
        protocolTreasury = _treasury;
    }

    function setRefereeOracle(address _oracle) external onlyOwner {
        require(_oracle != address(0), "Invalid oracle");
        emit RefereeOracleUpdated(refereeOracle, _oracle);
        refereeOracle = _oracle;
    }

    function setCircuitVerifier(address _verifier) external onlyOwner {
        emit CircuitVerifierUpdated(circuitVerifier, _verifier);
        circuitVerifier = _verifier;
    }

    function fundTournamentOKB(bytes32 _tournamentId) external payable nonReentrant {
        _fundOKBInternal(_tournamentId, 0);
    }

    function fundTournamentOKB(bytes32 _tournamentId, uint256 _minParticipants) external payable nonReentrant {
        _fundOKBInternal(_tournamentId, _minParticipants);
    }

    function _fundOKBInternal(bytes32 _tournamentId, uint256 _minParticipants) internal {
        require(msg.value > 0, "Prize must be > 0");
        require(tournaments[_tournamentId].createdAt == 0, "Tournament exists");

        tournaments[_tournamentId] = Tournament({
            tournamentId: _tournamentId,
            sponsor: msg.sender,
            tokenAddress: address(0),
            prizeAmount: msg.value,
            minParticipants: _minParticipants,
            registeredParticipants: 0,
            tokenId: 0,
            isNft: false,
            createdAt: block.timestamp,
            status: TournamentStatus.ACTIVE
        });

        emit TournamentFunded(_tournamentId, msg.sender, address(0), msg.value);
    }

    function fundTournamentERC20(
        bytes32 _tournamentId,
        address _tokenAddress,
        uint256 _amount
    ) external nonReentrant {
        _fundERC20Internal(_tournamentId, _tokenAddress, _amount, 0);
    }

    function fundTournamentERC20(
        bytes32 _tournamentId,
        address _tokenAddress,
        uint256 _amount,
        uint256 _minParticipants
    ) external nonReentrant {
        _fundERC20Internal(_tournamentId, _tokenAddress, _amount, _minParticipants);
    }

    function _fundERC20Internal(
        bytes32 _tournamentId,
        address _tokenAddress,
        uint256 _amount,
        uint256 _minParticipants
    ) internal {
        require(_tokenAddress != address(0), "Invalid token");
        require(_amount > 0, "Amount must be > 0");
        require(tournaments[_tournamentId].createdAt == 0, "Tournament exists");

        uint256 balBefore = IERC20(_tokenAddress).balanceOf(address(this));
        IERC20(_tokenAddress).safeTransferFrom(msg.sender, address(this), _amount);
        uint256 actualReceived = IERC20(_tokenAddress).balanceOf(address(this)) - balBefore;
        require(actualReceived > 0, "No tokens received");

        tournaments[_tournamentId] = Tournament({
            tournamentId: _tournamentId,
            sponsor: msg.sender,
            tokenAddress: _tokenAddress,
            prizeAmount: actualReceived,
            minParticipants: _minParticipants,
            registeredParticipants: 0,
            tokenId: 0,
            isNft: false,
            createdAt: block.timestamp,
            status: TournamentStatus.ACTIVE
        });

        emit TournamentFunded(_tournamentId, msg.sender, _tokenAddress, actualReceived);
    }

    function updateParticipantCount(
        bytes32 _tournamentId,
        uint256 _count
    ) external {
        require(
            msg.sender == refereeOracle || msg.sender == circuitVerifier || msg.sender == owner(),
            "Unauthorized"
        );
        Tournament storage t = tournaments[_tournamentId];
        require(t.status == TournamentStatus.ACTIVE, "Tournament not active");
        t.registeredParticipants = _count;
        emit ParticipantsUpdated(_tournamentId, _count);
    }

    /**
     * @notice Settles a tournament and distributes prizes to winners deducting 2.5% protocol take-rate.
     */
    function settleTournament(
        bytes32 _tournamentId,
        address[] memory _winners,
        uint256[] memory _payouts
    ) public nonReentrant {
        require(
            msg.sender == refereeOracle || msg.sender == circuitVerifier || msg.sender == owner(),
            "Unauthorized referee"
        );
        require(_winners.length > 0 && _winners.length == _payouts.length, "Mismatched winners and payouts");

        Tournament storage t = tournaments[_tournamentId];
        require(t.status == TournamentStatus.ACTIVE, "Tournament not active");

        t.status = TournamentStatus.SETTLED;

        // Calculate 2.5% protocol take-rate
        uint256 feeAmount = (t.prizeAmount * PROTOCOL_FEE_BPS) / BPS_DENOMINATOR;
        uint256 distributablePrize = t.prizeAmount - feeAmount;

        // 1. Transfer protocol fee
        if (feeAmount > 0) {
            _safeTransferFunds(t.tokenAddress, protocolTreasury, feeAmount, _tournamentId);
            emit TreasuryFeePaid(_tournamentId, protocolTreasury, t.tokenAddress, feeAmount);
        }

        // 2. Transfer distributable prizes to winners proportionally based on _payouts weights
        uint256 totalPayoutWeight = 0;
        for (uint256 i = 0; i < _payouts.length; i++) {
            totalPayoutWeight += _payouts[i];
        }
        require(totalPayoutWeight > 0, "Zero payout weight");

        uint256 distributed = 0;
        for (uint256 i = 0; i < _winners.length; i++) {
            require(_winners[i] != address(0), "Invalid winner address");
            uint256 winnerAmount;
            if (i == _winners.length - 1) {
                // Assign all remaining distributable dust to last winner to ensure exact total match
                winnerAmount = distributablePrize - distributed;
            } else {
                winnerAmount = (_payouts[i] * distributablePrize) / totalPayoutWeight;
                distributed += winnerAmount;
            }

            if (winnerAmount > 0) {
                _safeTransferFunds(t.tokenAddress, _winners[i], winnerAmount, _tournamentId);
            }
        }

        emit TournamentSettled(_tournamentId, _winners, _payouts, feeAmount);
    }

    /**
     * @notice Convenience helper to settle single-elimination bracket championships (1 winner).
     */
    function settleBracket(bytes32 _tournamentId, address _champion) external {
        address[] memory winners = new address[](1);
        winners[0] = _champion;
        uint256[] memory payouts = new uint256[](1);
        payouts[0] = 10000;
        settleTournament(_tournamentId, winners, payouts);
    }

    /**
     * @notice Convenience helper to settle 7-day sprint leaderboards (top 3 winners).
     */
    function settleSprint(
        bytes32 _tournamentId,
        address[3] calldata _top3Winners,
        uint256[3] calldata _splitsBps
    ) external {
        require(
            _splitsBps[0] + _splitsBps[1] + _splitsBps[2] == BPS_DENOMINATOR,
            "Splits must sum to 10000 bps"
        );
        address[] memory winners = new address[](3);
        winners[0] = _top3Winners[0];
        winners[1] = _top3Winners[1];
        winners[2] = _top3Winners[2];

        uint256[] memory payouts = new uint256[](3);
        payouts[0] = _splitsBps[0];
        payouts[1] = _splitsBps[1];
        payouts[2] = _splitsBps[2];

        settleTournament(_tournamentId, winners, payouts);
    }

    /**
     * @notice Sponsor or admin cancellation mechanism with 100% refund.
     */
    function cancelTournament(bytes32 _tournamentId) public nonReentrant {
        Tournament storage t = tournaments[_tournamentId];
        require(t.status == TournamentStatus.ACTIVE, "Tournament not active");

        bool isOracle = (msg.sender == refereeOracle || msg.sender == circuitVerifier || msg.sender == owner());
        bool isSponsor = (msg.sender == t.sponsor);
        bool isSetupWindow = (block.timestamp <= t.createdAt + SETUP_CANCEL_WINDOW);
        bool isTimedOut = (block.timestamp >= t.createdAt + SPONSOR_CANCEL_TIMEOUT);
        bool underfilled = (t.minParticipants > 0 && t.registeredParticipants < t.minParticipants);

        require(
            isOracle || (isSponsor && (isSetupWindow || isTimedOut || underfilled)),
            "Not authorized to cancel"
        );

        t.status = TournamentStatus.CANCELLED;
        uint256 refundAmount = t.prizeAmount;

        if (refundAmount > 0) {
            _safeTransferFunds(t.tokenAddress, t.sponsor, refundAmount, _tournamentId);
        }

        emit TournamentCancelled(_tournamentId, t.sponsor, refundAmount);
    }

    /**
     * @notice Direct cancellation helper if minimum participants are not met.
     */
    function cancelUnfilledTournament(bytes32 _tournamentId) external {
        Tournament storage t = tournaments[_tournamentId];
        require(
            t.minParticipants > 0 && t.registeredParticipants < t.minParticipants,
            "Tournament has met minimum participants"
        );
        cancelTournament(_tournamentId);
    }

    function withdrawPendingPrize(address _tokenAddress) external nonReentrant {
        if (_tokenAddress == address(0)) {
            uint256 amount = pendingWithdrawalsOKB[msg.sender];
            require(amount > 0, "No pending OKB");
            pendingWithdrawalsOKB[msg.sender] = 0;
            (bool success, ) = payable(msg.sender).call{value: amount}("");
            require(success, "OKB transfer failed");
            emit PrizeWithdrawn(msg.sender, address(0), amount);
        } else {
            uint256 amount = pendingWithdrawalsERC20[_tokenAddress][msg.sender];
            require(amount > 0, "No pending tokens");
            pendingWithdrawalsERC20[_tokenAddress][msg.sender] = 0;
            IERC20(_tokenAddress).safeTransfer(msg.sender, amount);
            emit PrizeWithdrawn(msg.sender, _tokenAddress, amount);
        }
    }

    function withdrawPendingPrizeOKB() external {
        this.withdrawPendingPrize(address(0));
    }

    function withdrawPendingPrizeERC20(address _tokenAddress) external {
        this.withdrawPendingPrize(_tokenAddress);
    }

    function getTournament(bytes32 _tournamentId) external view returns (Tournament memory) {
        return tournaments[_tournamentId];
    }

    function _safeTransferFunds(
        address _tokenAddress,
        address _recipient,
        uint256 _amount,
        bytes32 _tournamentId
    ) internal {
        if (_recipient == address(0) || _amount == 0) return;

        if (_tokenAddress == address(0)) {
            (bool success, ) = payable(_recipient).call{value: _amount, gas: 10000}("");
            if (!success) {
                pendingWithdrawalsOKB[_recipient] += _amount;
                emit PrizeCreditedForWithdrawal(_tournamentId, _recipient, address(0), _amount);
            }
        } else {
            try IERC20(_tokenAddress).transfer(_recipient, _amount) returns (bool res) {
                if (!res) {
                    pendingWithdrawalsERC20[_tokenAddress][_recipient] += _amount;
                    emit PrizeCreditedForWithdrawal(_tournamentId, _recipient, _tokenAddress, _amount);
                }
            } catch {
                pendingWithdrawalsERC20[_tokenAddress][_recipient] += _amount;
                emit PrizeCreditedForWithdrawal(_tournamentId, _recipient, _tokenAddress, _amount);
            }
        }
    }

    function onERC721Received(
        address,
        address,
        uint256,
        bytes calldata
    ) external pure override returns (bytes4) {
        return this.onERC721Received.selector;
    }

    receive() external payable {}
}
