const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("CircuitRefereeVerifier & NexPlayGenesisRelic (OKX X Layer)", function () {
  let verifier, relic, escrow;
  let owner, treasury, verifierSigner, player1, player2, attacker;
  let chainId;

  beforeEach(async function () {
    [owner, treasury, verifierSigner, player1, player2, attacker] = await ethers.getSigners();
    const network = await ethers.provider.getNetwork();
    chainId = network.chainId;

    // 1. Deploy CircuitRefereeVerifier
    const VerifierFactory = await ethers.getContractFactory("contracts/src/xlayer/CircuitRefereeVerifier.sol:CircuitRefereeVerifier");
    verifier = await VerifierFactory.deploy(verifierSigner.address);
    await verifier.waitForDeployment();

    // 2. Deploy TournamentPrizeEscrow
    const EscrowFactory = await ethers.getContractFactory("contracts/src/xlayer/TournamentPrizeEscrow.sol:TournamentPrizeEscrow");
    escrow = await EscrowFactory.deploy(treasury.address, verifierSigner.address);
    await escrow.waitForDeployment();

    // 3. Deploy NexPlayGenesisRelic
    const RelicFactory = await ethers.getContractFactory("contracts/src/xlayer/NexPlayGenesisRelic.sol:NexPlayGenesisRelic");
    relic = await RelicFactory.deploy(treasury.address, await escrow.getAddress(), verifierSigner.address);
    await relic.waitForDeployment();
  });

  describe("1. CircuitRefereeVerifier: Anti-Collusion & Signatures", function () {
    async function signCertificate(cert, signer) {
      const messageHash = ethers.solidityPackedKeccak256(
        ["bytes32", "bytes32", "uint8", "address", "uint16", "bytes32", "uint256", "uint256"],
        [
          cert.tournamentId,
          cert.matchId,
          cert.gameType,
          cert.winner,
          cert.totalMoves,
          cert.terminalStateHash,
          cert.timestamp,
          chainId
        ]
      );
      return await signer.signMessage(ethers.getBytes(messageHash));
    }

    it("should certify a legitimate Chess match (>= 15 moves)", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("MATCH_CHESS_01"));
      const tournamentId = ethers.keccak256(ethers.toUtf8Bytes("TOURNAMENT_01"));
      const boardHash = ethers.keccak256(ethers.toUtf8Bytes("CHESS_FEN_FINAL"));
      const timestamp = Math.floor(Date.now() / 1000);

      const cert = {
        tournamentId,
        matchId,
        gameType: 1, // Chess
        participants: [player1.address, player2.address],
        winner: player1.address,
        totalMoves: 28, // >= 15 moves
        terminalStateHash: boardHash,
        timestamp,
        signature: "0x"
      };

      cert.signature = await signCertificate(cert, verifierSigner);

      await expect(verifier.verifyMatchCertificate(cert))
        .to.emit(verifier, "MatchCertified")
        .withArgs(matchId, tournamentId, 1, player1.address, 28, boardHash);

      expect(await verifier.isMatchCertified(matchId)).to.be.true;
    });

    it("should certify fast checkmates (e.g. 4-move Scholar's Mate)", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("MATCH_CHESS_FAST"));
      const tournamentId = ethers.keccak256(ethers.toUtf8Bytes("TOURNAMENT_01"));
      const boardHash = ethers.keccak256(ethers.toUtf8Bytes("CHESS_FEN_FAST"));
      const timestamp = Math.floor(Date.now() / 1000);

      const cert = {
        tournamentId,
        matchId,
        gameType: 1, // Chess
        participants: [player1.address, player2.address],
        winner: player1.address,
        totalMoves: 4, // 4-move Scholar's Mate
        terminalStateHash: boardHash,
        timestamp,
        signature: "0x"
      };

      cert.signature = await signCertificate(cert, verifierSigner);

      await expect(verifier.verifyMatchCertificate(cert))
        .to.emit(verifier, "MatchCertified")
        .withArgs(matchId, tournamentId, 1, player1.address, 4, boardHash);
      expect(await verifier.isMatchCertified(matchId)).to.be.true;
    });

    it("should certify a legitimate Checkers match (>= 10 moves)", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("MATCH_CHECKERS_01"));
      const tournamentId = ethers.keccak256(ethers.toUtf8Bytes("TOURNAMENT_01"));
      const boardHash = ethers.keccak256(ethers.toUtf8Bytes("CHECKERS_FINAL"));
      const timestamp = Math.floor(Date.now() / 1000);

      const cert = {
        tournamentId,
        matchId,
        gameType: 2, // Checkers
        participants: [player1.address, player2.address],
        winner: player1.address,
        totalMoves: 14, // >= 10
        terminalStateHash: boardHash,
        timestamp,
        signature: "0x"
      };

      cert.signature = await signCertificate(cert, verifierSigner);

      await expect(verifier.verifyMatchCertificate(cert)).to.emit(verifier, "MatchCertified");
      expect(await verifier.isMatchCertified(matchId)).to.be.true;
    });

    it("should reject match with 0 moves failing digital logic netlist", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("MATCH_CHECKERS_ZERO"));
      const tournamentId = ethers.keccak256(ethers.toUtf8Bytes("TOURNAMENT_01"));
      const boardHash = ethers.keccak256(ethers.toUtf8Bytes("CHECKERS_ZERO"));
      const timestamp = Math.floor(Date.now() / 1000);

      const cert = {
        tournamentId,
        matchId,
        gameType: 2, // Checkers
        participants: [player1.address, player2.address],
        winner: player1.address,
        totalMoves: 0, // 0 moves!
        terminalStateHash: boardHash,
        timestamp,
        signature: "0x"
      };

      cert.signature = await signCertificate(cert, verifierSigner);

      await expect(verifier.verifyMatchCertificate(cert)).to.be.revertedWith(
        "ERROR_CIRCUIT_VERIFICATION_FAILED: Digital logic rejected"
      );
    });

    it("should certify a legitimate Ludo match (>= 20 moves)", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("MATCH_LUDO_01"));
      const tournamentId = ethers.keccak256(ethers.toUtf8Bytes("TOURNAMENT_01"));
      const boardHash = ethers.keccak256(ethers.toUtf8Bytes("LUDO_FINAL"));
      const timestamp = Math.floor(Date.now() / 1000);

      const cert = {
        tournamentId,
        matchId,
        gameType: 3, // Ludo
        participants: [player1.address, player2.address],
        winner: player1.address,
        totalMoves: 45, // >= 20
        terminalStateHash: boardHash,
        timestamp,
        signature: "0x"
      };

      cert.signature = await signCertificate(cert, verifierSigner);

      await expect(verifier.verifyMatchCertificate(cert)).to.emit(verifier, "MatchCertified");
      expect(await verifier.isMatchCertified(matchId)).to.be.true;
    });

    it("should reject forged signature from unauthorized signer", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("MATCH_FORGED_01"));
      const tournamentId = ethers.keccak256(ethers.toUtf8Bytes("TOURNAMENT_01"));
      const boardHash = ethers.keccak256(ethers.toUtf8Bytes("BOARD_HASH"));
      const timestamp = Math.floor(Date.now() / 1000);

      const cert = {
        tournamentId,
        matchId,
        gameType: 1,
        participants: [player1.address, player2.address],
        winner: player1.address,
        totalMoves: 25,
        terminalStateHash: boardHash,
        timestamp,
        signature: "0x"
      };

      // Attacker signs instead of verifierSigner!
      cert.signature = await signCertificate(cert, attacker);

      await expect(verifier.verifyMatchCertificate(cert)).to.be.revertedWith(
        "Invalid match signature"
      );
    });

    it("should reject if winner is not one of the participants", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("MATCH_BAD_WINNER"));
      const tournamentId = ethers.keccak256(ethers.toUtf8Bytes("TOURNAMENT_01"));
      const boardHash = ethers.keccak256(ethers.toUtf8Bytes("BOARD_HASH"));
      const timestamp = Math.floor(Date.now() / 1000);

      const cert = {
        tournamentId,
        matchId,
        gameType: 1,
        participants: [player1.address, player2.address],
        winner: attacker.address, // Not in participants!
        totalMoves: 25,
        terminalStateHash: boardHash,
        timestamp,
        signature: "0x"
      };

      cert.signature = await signCertificate(cert, verifierSigner);

      await expect(verifier.verifyMatchCertificate(cert)).to.be.revertedWith(
        "Winner not in participants"
      );
    });

    it("should reject duplicate certification of the same match (anti-replay)", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("MATCH_REPLAY_TEST"));
      const tournamentId = ethers.keccak256(ethers.toUtf8Bytes("TOURNAMENT_01"));
      const boardHash = ethers.keccak256(ethers.toUtf8Bytes("BOARD_HASH"));
      const timestamp = Math.floor(Date.now() / 1000);

      const cert = {
        tournamentId,
        matchId,
        gameType: 1,
        participants: [player1.address, player2.address],
        winner: player1.address,
        totalMoves: 25,
        terminalStateHash: boardHash,
        timestamp,
        signature: "0x"
      };

      cert.signature = await signCertificate(cert, verifierSigner);

      await verifier.verifyMatchCertificate(cert);

      await expect(verifier.verifyMatchCertificate(cert)).to.be.revertedWith(
        "Match already certified"
      );
    });
  });

  describe("2. NexPlayGenesisRelic: Minting, Royalties & Dynamic SVG", function () {
    async function signRelicVoucher(champion, matchId, gameType, winningMove, signer) {
      const messageHash = ethers.solidityPackedKeccak256(
        ["address", "bytes32", "uint8", "string", "uint256"],
        [champion, matchId, gameType, winningMove, chainId]
      );
      return await signer.signMessage(ethers.getBytes(messageHash));
    }

    it("should successfully mint a Genesis Relic for $0.50 mint fee and forward fee to escrow", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("CHAMPION_MATCH_01"));
      const winningMove = "Qxf7#";
      const mintFee = await relic.mintFee();

      const voucherSig = await signRelicVoucher(
        player1.address,
        matchId,
        1, // Chess
        winningMove,
        verifierSigner
      );

      const escrowAddress = await escrow.getAddress();
      const escrowBalanceBefore = await ethers.provider.getBalance(escrowAddress);

      await expect(
        relic.connect(player1).mintRelic(matchId, 1, winningMove, voucherSig, { value: mintFee })
      )
        .to.emit(relic, "RelicMinted")
        .withArgs(1, player1.address, matchId, 1, winningMove);

      expect(await relic.balanceOf(player1.address)).to.equal(1);
      expect(await relic.ownerOf(1)).to.equal(player1.address);
      expect(await relic.totalSupply()).to.equal(1);

      // Verify fee was forwarded to escrow
      const escrowBalanceAfter = await ethers.provider.getBalance(escrowAddress);
      expect(escrowBalanceAfter - escrowBalanceBefore).to.equal(mintFee);

      // Verify lifetime sprint pass waiver
      expect(await relic.isRelicHolder(player1.address)).to.be.true;
      expect(await relic.isRelicHolder(player2.address)).to.be.false;
    });

    it("should reject minting if fee is insufficient", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("CHAMPION_MATCH_FEE"));
      const winningMove = "Nf3#";
      const voucherSig = await signRelicVoucher(player1.address, matchId, 1, winningMove, verifierSigner);

      await expect(
        relic.connect(player1).mintRelic(matchId, 1, winningMove, voucherSig, { value: 0 })
      ).to.be.revertedWith("Insufficient Mint Fee");
    });

    it("should reject forged relic voucher signature", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("CHAMPION_MATCH_FORGED"));
      const winningMove = "Qxd8#";
      const mintFee = await relic.mintFee();

      // Attacker signs voucher
      const voucherSig = await signRelicVoucher(player1.address, matchId, 1, winningMove, attacker);

      await expect(
        relic.connect(player1).mintRelic(matchId, 1, winningMove, voucherSig, { value: mintFee })
      ).to.be.revertedWith("Invalid Win Voucher Signature");
    });

    it("should reject minting if another player attempts to use the voucher", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("CHAMPION_MATCH_STEAL"));
      const winningMove = "Rd8#";
      const mintFee = await relic.mintFee();

      // Voucher signed specifically for player1
      const voucherSig = await signRelicVoucher(player1.address, matchId, 1, winningMove, verifierSigner);

      // Attacker tries to submit it
      await expect(
        relic.connect(attacker).mintRelic(matchId, 1, winningMove, voucherSig, { value: mintFee })
      ).to.be.revertedWith("Invalid Win Voucher Signature");
    });

    it("should reject replay minting of the same matchId", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("CHAMPION_MATCH_REPLAY"));
      const winningMove = "Re8#";
      const mintFee = await relic.mintFee();

      const voucherSig = await signRelicVoucher(player1.address, matchId, 1, winningMove, verifierSigner);

      await relic.connect(player1).mintRelic(matchId, 1, winningMove, voucherSig, { value: mintFee });

      await expect(
        relic.connect(player1).mintRelic(matchId, 1, winningMove, voucherSig, { value: mintFee })
      ).to.be.revertedWith("Relic Already Minted for Match");
    });

    it("should enforce EIP-2981 3.0% secondary royalty correctly", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("CHAMPION_ROYALTY_TEST"));
      const winningMove = "Qh7#";
      const mintFee = await relic.mintFee();

      const voucherSig = await signRelicVoucher(player1.address, matchId, 1, winningMove, verifierSigner);
      await relic.connect(player1).mintRelic(matchId, 1, winningMove, voucherSig, { value: mintFee });

      const salePrice = ethers.parseEther("10"); // 10 OKB
      const [receiver, royaltyAmount] = await relic.royaltyInfo(1, salePrice);

      expect(receiver).to.equal(treasury.address);
      // 3.0% of 10 ETH = 0.3 ETH
      expect(royaltyAmount).to.equal(ethers.parseEther("0.3"));
    });

    it("should generate valid dynamic on-chain Base64 metadata and SVG via tokenURI", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("SVG_MATCH_01"));
      const winningMove = "Qxf7#";
      const mintFee = await relic.mintFee();

      const voucherSig = await signRelicVoucher(player1.address, matchId, 1, winningMove, verifierSigner);
      await relic.connect(player1).mintRelic(matchId, 1, winningMove, voucherSig, { value: mintFee });

      const uri = await relic.tokenURI(1);
      expect(uri).to.include("data:application/json;base64,");

      // Decode base64 JSON
      const jsonBase64 = uri.replace("data:application/json;base64,", "");
      const jsonBuffer = Buffer.from(jsonBase64, "base64");
      const metadata = JSON.parse(jsonBuffer.toString("utf8"));

      expect(metadata.name).to.equal("NexPlay Genesis Relic #1");
      expect(metadata.description).to.include("On-Chain Vector SVG Champion Trophy on OKX X Layer");
      expect(metadata.image).to.include("data:image/svg+xml;base64,");

      // Decode embedded SVG
      const svgBase64 = metadata.image.replace("data:image/svg+xml;base64,", "");
      const svgString = Buffer.from(svgBase64, "base64").toString("utf8");

      expect(svgString).to.include("<svg");
      expect(svgString).to.include("NEXPLAY RELIC");
      expect(svgString).to.include("#1 Chess");
      expect(svgString).to.include("MOVE: Qxf7#");
      expect(svgString).to.include("OKX X LAYER");
      expect(svgString).to.include("TAPEOUT DIGITAL CIRCUIT CERTIFIED");
    });
  });
});
