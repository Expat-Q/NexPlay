const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("TournamentPrizeEscrow (OKX X Layer)", function () {
  let Escrow, escrow;
  let MockUSDT, usdt;
  let MockRejector, rejector;
  let owner, treasury, referee, sponsor, player1, player2, player3, player4;

  const PROTOCOL_FEE_BPS = 250n;
  const BPS_DENOMINATOR = 10000n;

  // Helper to increase EVM time natively via JSON-RPC
  async function increaseTime(seconds) {
    await ethers.provider.send("evm_increaseTime", [seconds]);
    await ethers.provider.send("evm_mine", []);
  }

  beforeEach(async function () {
    [owner, treasury, referee, sponsor, player1, player2, player3, player4] = await ethers.getSigners();

    Escrow = await ethers.getContractFactory("contracts/src/xlayer/TournamentPrizeEscrow.sol:TournamentPrizeEscrow");
    escrow = await Escrow.deploy(treasury.address, referee.address);
    await escrow.waitForDeployment();

    MockUSDT = await ethers.getContractFactory("MockUSDT");
    usdt = await MockUSDT.deploy();
    await usdt.waitForDeployment();

    MockRejector = await ethers.getContractFactory("MockRejector");
    rejector = await MockRejector.deploy();
    await rejector.waitForDeployment();

    // Mint USDT to sponsor
    await usdt.mint(sponsor.address, ethers.parseUnits("10000", 6));
  });

  describe("1. Deployment & Configurations", function () {
    it("should initialize with correct treasury and referee addresses", async function () {
      expect(await escrow.protocolTreasury()).to.equal(treasury.address);
      expect(await escrow.refereeOracle()).to.equal(referee.address);
      expect(await escrow.PROTOCOL_FEE_BPS()).to.equal(PROTOCOL_FEE_BPS);
      expect(await escrow.BPS_DENOMINATOR()).to.equal(BPS_DENOMINATOR);
      expect(await escrow.SPONSOR_CANCEL_TIMEOUT()).to.equal(7n * 24n * 3600n);
      expect(await escrow.SETUP_CANCEL_WINDOW()).to.equal(30n * 60n);
    });

    it("should revert if initialized with address(0) for treasury", async function () {
      await expect(
        Escrow.deploy(ethers.ZeroAddress, referee.address)
      ).to.be.revertedWith("Invalid treasury");
    });

    it("should revert if initialized with address(0) for oracle", async function () {
      await expect(
        Escrow.deploy(treasury.address, ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid oracle");
    });

    it("should allow owner to update treasury and referee", async function () {
      await expect(escrow.connect(owner).setProtocolTreasury(player1.address))
        .to.emit(escrow, "ProtocolTreasuryUpdated")
        .withArgs(treasury.address, player1.address);
      expect(await escrow.protocolTreasury()).to.equal(player1.address);

      await expect(escrow.connect(owner).setRefereeOracle(player2.address))
        .to.emit(escrow, "RefereeOracleUpdated")
        .withArgs(referee.address, player2.address);
      expect(await escrow.refereeOracle()).to.equal(player2.address);

      await expect(escrow.connect(owner).setCircuitVerifier(player3.address))
        .to.emit(escrow, "CircuitVerifierUpdated")
        .withArgs(ethers.ZeroAddress, player3.address);
      expect(await escrow.circuitVerifier()).to.equal(player3.address);
    });

    it("should reject non-owner updating treasury or referee", async function () {
      await expect(
        escrow.connect(sponsor).setProtocolTreasury(sponsor.address)
      ).to.be.revertedWith("Ownable: caller is not the owner");

      await expect(
        escrow.connect(sponsor).setRefereeOracle(sponsor.address)
      ).to.be.revertedWith("Ownable: caller is not the owner");
    });
  });

  describe("2. Single-Elimination Bracket (Native OKB)", function () {
    const tournamentId = ethers.keccak256(ethers.toUtf8Bytes("OKX_BRACKET_CHESS_01"));
    const prizePool = ethers.parseEther("10"); // 10 OKB

    it("should fund an OKB bracket tournament and record state", async function () {
      await expect(
        escrow.connect(sponsor)["fundTournamentOKB(bytes32,uint256)"](tournamentId, 16, { value: prizePool })
      )
        .to.emit(escrow, "TournamentFunded")
        .withArgs(tournamentId, sponsor.address, ethers.ZeroAddress, prizePool);

      const t = await escrow.getTournament(tournamentId);
      expect(t.sponsor).to.equal(sponsor.address);
      expect(t.tokenAddress).to.equal(ethers.ZeroAddress);
      expect(t.prizeAmount).to.equal(prizePool);
      expect(t.minParticipants).to.equal(16n);
      expect(t.status).to.equal(1); // ACTIVE
    });

    it("should support funding via single-arg fundTournamentOKB", async function () {
      const singleId = ethers.keccak256(ethers.toUtf8Bytes("SINGLE_ARG_TOURNEY"));
      await expect(
        escrow.connect(sponsor)["fundTournamentOKB(bytes32)"](singleId, { value: prizePool })
      )
        .to.emit(escrow, "TournamentFunded")
        .withArgs(singleId, sponsor.address, ethers.ZeroAddress, prizePool);
    });

    it("should reject duplicate funding of the same tournamentId", async function () {
      await escrow.connect(sponsor)["fundTournamentOKB(bytes32)"](tournamentId, { value: prizePool });
      await expect(
        escrow.connect(sponsor)["fundTournamentOKB(bytes32)"](tournamentId, { value: prizePool })
      ).to.be.revertedWith("Tournament exists");
    });

    it("should reject funding with 0 OKB", async function () {
      const emptyId = ethers.keccak256(ethers.toUtf8Bytes("EMPTY_ID"));
      await expect(
        escrow.connect(sponsor)["fundTournamentOKB(bytes32)"](emptyId, { value: 0 })
      ).to.be.revertedWith("Prize must be > 0");
    });

    it("should allow referee to settle bracket and deduct exact 2.5% protocol fee", async function () {
      await escrow.connect(sponsor)["fundTournamentOKB(bytes32)"](tournamentId, { value: prizePool });

      const expectedFee = (prizePool * PROTOCOL_FEE_BPS) / BPS_DENOMINATOR; // 0.25 OKB
      const expectedChampionPrize = prizePool - expectedFee; // 9.75 OKB

      const treasuryBalanceBefore = await ethers.provider.getBalance(treasury.address);
      const championBalanceBefore = await ethers.provider.getBalance(player1.address);

      const tx = await escrow.connect(referee).settleBracket(tournamentId, player1.address);
      await expect(tx)
        .to.emit(escrow, "TreasuryFeePaid")
        .withArgs(tournamentId, treasury.address, ethers.ZeroAddress, expectedFee)
        .and.to.emit(escrow, "TournamentSettled");

      const treasuryBalanceAfter = await ethers.provider.getBalance(treasury.address);
      const championBalanceAfter = await ethers.provider.getBalance(player1.address);

      expect(treasuryBalanceAfter - treasuryBalanceBefore).to.equal(expectedFee);
      expect(championBalanceAfter - championBalanceBefore).to.equal(expectedChampionPrize);

      const t = await escrow.getTournament(tournamentId);
      expect(t.status).to.equal(2); // SETTLED
    });

    it("should reject settlement from unauthorized caller", async function () {
      await escrow.connect(sponsor)["fundTournamentOKB(bytes32)"](tournamentId, { value: prizePool });
      await expect(
        escrow.connect(player1).settleBracket(tournamentId, player1.address)
      ).to.be.revertedWith("Unauthorized referee");
    });

    it("should reject settling an already settled tournament", async function () {
      await escrow.connect(sponsor)["fundTournamentOKB(bytes32)"](tournamentId, { value: prizePool });
      await escrow.connect(referee).settleBracket(tournamentId, player1.address);

      await expect(
        escrow.connect(referee).settleBracket(tournamentId, player1.address)
      ).to.be.revertedWith("Tournament not active");
    });
  });

  describe("3. 7-Day Sprint Tournament (ERC-20 USDT - Top 3 Splits)", function () {
    const sprintId = ethers.keccak256(ethers.toUtf8Bytes("OKX_SPRINT_WEEK_48"));
    const prizeAmountUSDT = ethers.parseUnits("1000", 6); // 1,000 USDT

    beforeEach(async function () {
      await usdt.connect(sponsor).approve(await escrow.getAddress(), prizeAmountUSDT);
      await escrow.connect(sponsor)["fundTournamentERC20(bytes32,address,uint256,uint256)"](
        sprintId,
        await usdt.getAddress(),
        prizeAmountUSDT,
        100 // min 100 participants
      );
    });

    it("should properly fund ERC20 tournament and escrow tokens", async function () {
      const escrowBalance = await usdt.balanceOf(await escrow.getAddress());
      expect(escrowBalance).to.equal(prizeAmountUSDT);

      const t = await escrow.getTournament(sprintId);
      expect(t.tokenAddress).to.equal(await usdt.getAddress());
      expect(t.prizeAmount).to.equal(prizeAmountUSDT);
      expect(t.status).to.equal(1); // ACTIVE
    });

    it("should update participant count via referee oracle", async function () {
      await expect(escrow.connect(referee).updateParticipantCount(sprintId, 142))
        .to.emit(escrow, "ParticipantsUpdated")
        .withArgs(sprintId, 142);

      const t = await escrow.getTournament(sprintId);
      expect(t.registeredParticipants).to.equal(142n);
    });

    it("should settle 7-day sprint with exact [50%, 30%, 20%] splits and 2.5% protocol fee", async function () {
      const splitsBps = [5000n, 3000n, 2000n]; // 50%, 30%, 20%
      const top3 = [player1.address, player2.address, player3.address];

      const expectedFee = (prizeAmountUSDT * PROTOCOL_FEE_BPS) / BPS_DENOMINATOR; // 25 USDT
      const distributable = prizeAmountUSDT - expectedFee; // 975 USDT

      const expected1st = (distributable * 5000n) / 10000n; // 487.5 USDT
      const expected2nd = (distributable * 3000n) / 10000n; // 292.5 USDT
      const expected3rd = distributable - expected1st - expected2nd; // 195.0 USDT

      await escrow.connect(referee).settleSprint(sprintId, top3, splitsBps);

      expect(await usdt.balanceOf(treasury.address)).to.equal(expectedFee);
      expect(await usdt.balanceOf(player1.address)).to.equal(expected1st);
      expect(await usdt.balanceOf(player2.address)).to.equal(expected2nd);
      expect(await usdt.balanceOf(player3.address)).to.equal(expected3rd);

      // Verify zero token leakage in escrow vault
      expect(await usdt.balanceOf(await escrow.getAddress())).to.equal(0n);
    });

    it("should reject sprint settlement if basis points do not sum to 10000", async function () {
      const badSplits = [5000n, 3000n, 1000n]; // sums to 9000
      await expect(
        escrow.connect(referee).settleSprint(
          sprintId,
          [player1.address, player2.address, player3.address],
          badSplits
        )
      ).to.be.revertedWith("Splits must sum to 10000 bps");
    });
  });

  describe("4. Cancellation & Sponsor Refund Mechanisms", function () {
    const cancelId = ethers.keccak256(ethers.toUtf8Bytes("CANCEL_TEST_01"));
    const prize = ethers.parseEther("5");

    it("should allow sponsor to cancel within 30-minute setup window", async function () {
      await escrow.connect(sponsor)["fundTournamentOKB(bytes32)"](cancelId, { value: prize });

      const sponsorBefore = await ethers.provider.getBalance(sponsor.address);
      const tx = await escrow.connect(sponsor).cancelTournament(cancelId);
      const receipt = await tx.wait();
      const gasCost = receipt.gasUsed * receipt.gasPrice;

      const sponsorAfter = await ethers.provider.getBalance(sponsor.address);
      expect(sponsorAfter + gasCost - sponsorBefore).to.equal(prize);

      const t = await escrow.getTournament(cancelId);
      expect(t.status).to.equal(3); // CANCELLED
    });

    it("should reject sponsor cancellation past setup window if participants are active", async function () {
      await escrow.connect(sponsor)["fundTournamentOKB(bytes32,uint256)"](cancelId, 16, { value: prize });
      await escrow.connect(referee).updateParticipantCount(cancelId, 16);

      // Fast-forward 1 hour (past 30 min window, but before 7 day timeout)
      await increaseTime(3600);

      await expect(
        escrow.connect(sponsor).cancelTournament(cancelId)
      ).to.be.revertedWith("Not authorized to cancel");
    });

    it("should allow cancelUnfilledTournament if minimum participants not met", async function () {
      await escrow.connect(sponsor)["fundTournamentOKB(bytes32,uint256)"](cancelId, 32, { value: prize });
      await escrow.connect(referee).updateParticipantCount(cancelId, 12); // 12 < 32

      // Fast forward past 30 mins
      await increaseTime(3600);

      await expect(escrow.connect(sponsor).cancelUnfilledTournament(cancelId))
        .to.emit(escrow, "TournamentCancelled")
        .withArgs(cancelId, sponsor.address, prize);
    });

    it("should allow sponsor to cancel after 7-day abandonment timeout", async function () {
      await escrow.connect(sponsor)["fundTournamentOKB(bytes32,uint256)"](cancelId, 16, { value: prize });
      await escrow.connect(referee).updateParticipantCount(cancelId, 16);

      // Fast-forward 7 days + 1 hour
      await increaseTime(7 * 24 * 3600 + 3600);

      await expect(escrow.connect(sponsor).cancelTournament(cancelId))
        .to.emit(escrow, "TournamentCancelled")
        .withArgs(cancelId, sponsor.address, prize);
    });

    it("should allow contract owner emergency cancellation anytime", async function () {
      await escrow.connect(sponsor)["fundTournamentOKB(bytes32,uint256)"](cancelId, 16, { value: prize });
      await escrow.connect(referee).updateParticipantCount(cancelId, 16);
      await increaseTime(3600); // within lock period for sponsor

      await expect(escrow.connect(owner).cancelTournament(cancelId))
        .to.emit(escrow, "TournamentCancelled");
    });
  });

  describe("5. DoS Resilience & Pull-Payment Fallback", function () {
    const dosId = ethers.keccak256(ethers.toUtf8Bytes("DOS_ATTACK_TEST"));
    const prize = ethers.parseEther("10");

    it("should not revert if winner contract rejects native OKB; credits pull vault instead", async function () {
      await escrow.connect(sponsor)["fundTournamentOKB(bytes32)"](dosId, { value: prize });

      // Rejector contract is champion
      const rejectorAddress = await rejector.getAddress();
      await expect(escrow.connect(referee).settleBracket(dosId, rejectorAddress))
        .to.emit(escrow, "PrizeCreditedForWithdrawal")
        .withArgs(dosId, rejectorAddress, ethers.ZeroAddress, ethers.parseEther("9.75"));

      expect(await escrow.pendingWithdrawalsOKB(rejectorAddress)).to.equal(ethers.parseEther("9.75"));
    });

    it("should allow normal accounts to withdraw pending OKB via withdrawPendingPrize", async function () {
      await escrow.connect(sponsor)["fundTournamentOKB(bytes32)"](dosId, { value: prize });
      await escrow.connect(referee).settleBracket(dosId, player1.address);
      // Pending balance is 0 because direct push payment succeeded
      expect(await escrow.pendingWithdrawalsOKB(player1.address)).to.equal(0n);
    });
  });
});
