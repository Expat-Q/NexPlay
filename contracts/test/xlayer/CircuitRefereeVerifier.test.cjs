const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("CircuitRefereeVerifier (OKX X Layer)", function () {
  let Verifier, verifier;
  let owner, referee, player1, player2, player3, attacker;

  const CHESS = 1;
  const CHECKERS = 2;
  const LUDO = 3;

  beforeEach(async function () {
    [owner, referee, player1, player2, player3, attacker] = await ethers.getSigners();

    Verifier = await ethers.getContractFactory("CircuitRefereeVerifier");
    verifier = await Verifier.deploy(referee.address);
    await verifier.waitForDeployment();
  });

  async function createCertificate({
    tournamentId = ethers.keccak256(ethers.toUtf8Bytes("TOURNAMENT_01")),
    matchId = ethers.keccak256(ethers.toUtf8Bytes("MATCH_" + Math.random())),
    gameType = CHESS,
    participants = [player1.address, player2.address],
    winner = player1.address,
    totalMoves = 15,
    terminalStateHash = ethers.keccak256(ethers.toUtf8Bytes("FEN_STATE")),
    timestamp = Math.floor(Date.now() / 1000),
    signer = referee,
  }) {
    const chainId = (await ethers.provider.getNetwork()).chainId;

    const messageHash = ethers.keccak256(
      ethers.solidityPacked(
        ["bytes32", "bytes32", "uint8", "address", "uint16", "bytes32", "uint256", "uint256"],
        [
          tournamentId,
          matchId,
          gameType,
          winner,
          totalMoves,
          terminalStateHash,
          timestamp,
          chainId,
        ]
      )
    );

    const signature = await signer.signMessage(ethers.getBytes(messageHash));

    return {
      tournamentId,
      matchId,
      gameType,
      participants,
      winner,
      totalMoves,
      terminalStateHash,
      timestamp,
      signature,
    };
  }

  describe("1. Deployment & Signer Configuration", function () {
    it("should initialize with correct platform signer", async function () {
      expect(await verifier.platformSigner()).to.equal(referee.address);
    });

    it("should deploy and link TapeOutCircuitEngine by default", async function () {
      const engineAddress = await verifier.tapeOutEngine();
      expect(engineAddress).to.not.equal(ethers.ZeroAddress);
    });

    it("should revert if initialized with address(0)", async function () {
      await expect(Verifier.deploy(ethers.ZeroAddress)).to.be.revertedWith("Invalid platform signer");
    });

    it("should allow owner to update platform signer", async function () {
      await expect(verifier.connect(owner).setPlatformSigner(player3.address))
        .to.emit(verifier, "PlatformSignerUpdated")
        .withArgs(referee.address, player3.address);
      expect(await verifier.platformSigner()).to.equal(player3.address);
    });

    it("should reject non-owner updating signer", async function () {
      await expect(
        verifier.connect(attacker).setPlatformSigner(attacker.address)
      ).to.be.revertedWith("Ownable: caller is not the owner");
    });

    it("should allow owner to update TapeOutCircuitEngine", async function () {
      const EngineFactory = await ethers.getContractFactory("TapeOutCircuitEngine");
      const newEngine = await EngineFactory.deploy();
      await newEngine.waitForDeployment();

      await expect(verifier.connect(owner).setTapeOutEngine(await newEngine.getAddress()))
        .to.emit(verifier, "TapeOutEngineUpdated");

      expect(await verifier.tapeOutEngine()).to.equal(await newEngine.getAddress());
    });
  });

  describe("2. TapeOut Digital Logic Circuit Evaluation & Dynamic Move Acceptance", function () {
    it("should accept fast Chess checkmates (e.g. 2-move Fool's Mate or 4-move Scholar's Mate)", async function () {
      const foolsMateCert = await createCertificate({ gameType: CHESS, totalMoves: 2 });
      await expect(verifier.verifyMatchCertificate(foolsMateCert))
        .to.emit(verifier, "MatchCertified")
        .withArgs(foolsMateCert.matchId, foolsMateCert.tournamentId, CHESS, player1.address, 2, foolsMateCert.terminalStateHash);

      expect(await verifier.isMatchCertified(foolsMateCert.matchId)).to.be.true;

      const scholarsMateCert = await createCertificate({ gameType: CHESS, totalMoves: 4 });
      await expect(verifier.verifyMatchCertificate(scholarsMateCert))
        .to.emit(verifier, "MatchCertified");
      expect(await verifier.isMatchCertified(scholarsMateCert.matchId)).to.be.true;
    });

    it("should accept short Checkers matches (e.g. 4 moves)", async function () {
      const cert = await createCertificate({ gameType: CHECKERS, totalMoves: 4 });
      await expect(verifier.verifyMatchCertificate(cert)).to.emit(verifier, "MatchCertified");
      expect(await verifier.isMatchCertified(cert.matchId)).to.be.true;
    });

    it("should accept short Ludo matches (e.g. 6 moves)", async function () {
      const cert = await createCertificate({ gameType: LUDO, totalMoves: 6 });
      await expect(verifier.verifyMatchCertificate(cert)).to.emit(verifier, "MatchCertified");
      expect(await verifier.isMatchCertified(cert.matchId)).to.be.true;
    });

    it("should reject match with 0 moves (digital logic circuit netlist fails bit 0 checkmate signal)", async function () {
      const zeroMoveCert = await createCertificate({ gameType: CHESS, totalMoves: 0 });
      await expect(verifier.verifyMatchCertificate(zeroMoveCert)).to.be.revertedWith(
        "ERROR_CIRCUIT_VERIFICATION_FAILED: Digital logic rejected"
      );
    });

    it("should reject match with empty terminal state hash (circuit netlist fails bit 3 board hash)", async function () {
      const emptyHashCert = await createCertificate({
        gameType: CHESS,
        totalMoves: 10,
        terminalStateHash: ethers.ZeroHash,
      });
      await expect(verifier.verifyMatchCertificate(emptyHashCert)).to.be.revertedWith(
        "ERROR_CIRCUIT_VERIFICATION_FAILED: Digital logic rejected"
      );
    });
  });

  describe("3. Participant Legitimacy", function () {
    it("should reject if winner is not among participants", async function () {
      const cert = await createCertificate({
        participants: [player1.address, player2.address],
        winner: attacker.address,
        totalMoves: 20,
      });
      await expect(verifier.verifyMatchCertificate(cert)).to.be.revertedWith(
        "Winner not in participants"
      );
    });

    it("should reject if participants array has fewer than 2 players", async function () {
      const cert = await createCertificate({
        participants: [player1.address],
        winner: player1.address,
        totalMoves: 20,
      });
      await expect(verifier.verifyMatchCertificate(cert)).to.be.revertedWith(
        "Insufficient participants"
      );
    });
  });

  describe("4. Anti-Replay Protection", function () {
    it("should prevent certifying the same matchId twice", async function () {
      const cert = await createCertificate({ gameType: CHESS, totalMoves: 18 });
      await verifier.verifyMatchCertificate(cert);

      expect(await verifier.isMatchCertified(cert.matchId)).to.be.true;
      expect(await verifier.claimedMatches(cert.matchId)).to.be.true;

      await expect(verifier.verifyMatchCertificate(cert)).to.be.revertedWith(
        "Match already certified"
      );
    });
  });

  describe("5. Cryptographic Signature & Tampering Attack Vectors", function () {
    it("should reject signature forged by an unauthorized key", async function () {
      const cert = await createCertificate({
        gameType: CHESS,
        totalMoves: 20,
        signer: attacker, // Forged
      });
      await expect(verifier.verifyMatchCertificate(cert)).to.be.revertedWith(
        "Invalid match signature"
      );
    });

    it("should reject if certificate parameters are tampered after signing", async function () {
      const cert = await createCertificate({ gameType: CHESS, totalMoves: 20 });

      // Tamper with terminalStateHash
      cert.terminalStateHash = ethers.keccak256(ethers.toUtf8Bytes("TAMPERED_HASH"));
      await expect(verifier.verifyMatchCertificate(cert)).to.be.revertedWith(
        "Invalid match signature"
      );
    });
  });

  describe("6. Flat verifyMatch Helper", function () {
    it("should verify and certify match via flat parameter call", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("FLAT_MATCH_01"));
      const boardHash = ethers.keccak256(ethers.toUtf8Bytes("FINAL_BOARD"));
      const nonce = 101n;
      const chainId = (await ethers.provider.getNetwork()).chainId;

      const blockNum = await ethers.provider.getBlockNumber();
      const block = await ethers.provider.getBlock(blockNum);
      const nextTimestamp = block.timestamp + 1;
      await ethers.provider.send("evm_setNextBlockTimestamp", [nextTimestamp]);

      const messageHash = ethers.keccak256(
        ethers.solidityPacked(
          ["bytes32", "bytes32", "uint8", "address", "uint16", "bytes32", "uint256", "uint256"],
          [
            ethers.zeroPadValue(ethers.toBeHex(nonce), 32),
            matchId,
            CHESS,
            player1.address,
            16,
            boardHash,
            nextTimestamp,
            chainId,
          ]
        )
      );
      const signature = await referee.signMessage(ethers.getBytes(messageHash));

      await expect(
        verifier.verifyMatch(
          matchId,
          player1.address,
          player2.address,
          CHESS,
          16,
          boardHash,
          nonce,
          signature
        )
      ).to.emit(verifier, "MatchCertified");

      expect(await verifier.isMatchCertified(matchId)).to.be.true;
    });
  });
});
