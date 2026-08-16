// SPDX-License-Identifier: MIT
pragma solidity ^0.8.17;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";
import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

/**
 * @title TournamentPrizeEscrow
 * @dev Halal-compliant, non-custodial sponsored tournament prize escrow for Base & Robinhood Chain.
 *      - Sponsors/Founders deposit the prize pool (ETH or USDC)
 *      - Players participate purely based on skill (NO entry betting/wagering)
 *      - Contract distributes the prize trustlessly to top finishers without platform custody
 */
contract TournamentPrizeEscrow is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum TournamentStatus { CREATED, ACTIVE, SETTLED, CANCELLED }

    struct Tournament {
        bytes32 tournamentId;
        address sponsor;
        address tokenAddress; // address(0) for native ETH, or ERC20 (e.g. USDC)
        uint256 prizeAmount;
        uint256 createdAt;
        TournamentStatus status;
    }

    mapping(bytes32 => Tournament) public tournaments;
    address public refereeOracle;

    event TournamentFunded(
        bytes32 indexed tournamentId,
        address indexed sponsor,
        address tokenAddress,
        uint256 prizeAmount
    );

    event TournamentSettled(
        bytes32 indexed tournamentId,
        address[] winners,
        uint256[] payouts
    );

    event TournamentCancelled(
        bytes32 indexed tournamentId,
        address indexed sponsor,
        uint256 refundedAmount
    );

    constructor(address _refereeOracle) {
        refereeOracle = _refereeOracle != address(0) ? _refereeOracle : msg.sender;
    }

    function setRefereeOracle(address _newOracle) external onlyOwner {
        require(_newOracle != address(0), "Invalid oracle");
        refereeOracle = _newOracle;
    }

    /**
     * @notice Sponsor funds a tournament with native ETH (Base / Robinhood)
     */
    function fundTournamentETH(bytes32 _tournamentId) external payable nonReentrant {
        require(msg.value > 0, "Must send ETH");
        require(tournaments[_tournamentId].sponsor == address(0), "Already created");

        tournaments[_tournamentId] = Tournament({
            tournamentId: _tournamentId,
            sponsor: msg.sender,
            tokenAddress: address(0),
            prizeAmount: msg.value,
            createdAt: block.timestamp,
            status: TournamentStatus.ACTIVE
        });

        emit TournamentFunded(_tournamentId, msg.sender, address(0), msg.value);
    }

    /**
     * @notice Sponsor funds a tournament with ERC20 token (e.g. USDC on Base)
     */
    function fundTournamentERC20(
        bytes32 _tournamentId,
        address _tokenAddress,
        uint256 _prizeAmount
    ) external nonReentrant {
        require(_tokenAddress != address(0), "Invalid token");
        require(_prizeAmount > 0, "Prize must be > 0");
        require(tournaments[_tournamentId].sponsor == address(0), "Already created");

        IERC20(_tokenAddress).safeTransferFrom(msg.sender, address(this), _prizeAmount);

        tournaments[_tournamentId] = Tournament({
            tournamentId: _tournamentId,
            sponsor: msg.sender,
            tokenAddress: _tokenAddress,
            prizeAmount: _prizeAmount,
            createdAt: block.timestamp,
            status: TournamentStatus.ACTIVE
        });

        emit TournamentFunded(_tournamentId, msg.sender, _tokenAddress, _prizeAmount);
    }

    /**
     * @notice Settle tournament and distribute prize pool to verified winners
     */
    function settleTournament(
        bytes32 _tournamentId,
        address[] calldata _winners,
        uint256[] calldata _payouts
    ) external nonReentrant {
        require(msg.sender == refereeOracle || msg.sender == owner(), "Unauthorized referee");
        Tournament storage t = tournaments[_tournamentId];
        require(t.status == TournamentStatus.ACTIVE, "Not active");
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
                    require(sent, "ETH transfer failed");
                }
            }
        } else {
            for (uint256 i = 0; i < _winners.length; i++) {
                if (_payouts[i] > 0) {
                    IERC20(t.tokenAddress).safeTransfer(_winners[i], _payouts[i]);
                }
            }
        }

        emit TournamentSettled(_tournamentId, _winners, _payouts);
    }

    /**
     * @notice Cancel tournament and refund 100% to sponsor if tournament cancelled
     */
    function cancelTournament(bytes32 _tournamentId) external nonReentrant {
        Tournament storage t = tournaments[_tournamentId];
        require(t.status == TournamentStatus.ACTIVE, "Not active");
        require(msg.sender == t.sponsor || msg.sender == owner(), "Unauthorized");

        t.status = TournamentStatus.CANCELLED;
        uint256 refundAmount = t.prizeAmount;

        if (t.tokenAddress == address(0)) {
            (bool sent, ) = t.sponsor.call{value: refundAmount}("");
            require(sent, "ETH refund failed");
        } else {
            IERC20(t.tokenAddress).safeTransfer(t.sponsor, refundAmount);
        }

        emit TournamentCancelled(_tournamentId, t.sponsor, refundAmount);
    }
}
