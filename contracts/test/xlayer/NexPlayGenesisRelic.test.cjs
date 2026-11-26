const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("NexPlayGenesisRelic (OKX X Layer)", function () {
  let Relic, relic;
  let owner, treasury, escrow, verifierSigner, champion, player2, attacker;

  const MINT_FEE = ethers.parseEther("0.05"); // ~ $0.50 in OKB
  const ROYALTY_FEE_BPS = 300n; // 3.0%
  const BPS_DENOMINATOR = 10000n;

  beforeEach(async function () {
    [owner, treasury, escrow, verifierSigner, champion, player2, attacker] = await ethers.getSigners();

    Relic = await ethers.getContractFactory("NexPlayGenesisRelic");
    relic = await Relic.deploy(treasury.address, escrow.address, verifierSigner.address);
    await relic.waitForDeployment();
  });

  async function createRelicVoucher({
    player = champion.address,
    matchId = ethers.keccak256(ethers.toUtf8Bytes("RELIC_MATCH_" + Math.random())),
    gameType = 1, // Chess
    winningMove = "Qxf7#",
    signer = verifierSigner,
  }) {
    const chainId = (await ethers.provider.getNetwork()).chainId;

    const messageHash = ethers.keccak256(
      ethers.solidityPacked(
        ["address", "bytes32", "uint8", "string", "uint256"],
        [player, matchId, gameType, winningMove, chainId]
      )
    );

    const signature = await signer.signMessage(ethers.getBytes(messageHash));

    return {
      player,
      matchId,
      gameType,
      winningMove,
      signature,
    };
  }

  describe("1. Deployment & Supply Cap", function () {
    it("should initialize parameters correctly", async function () {
      expect(await relic.name()).to.equal("NexPlay Genesis Relic");
      expect(await relic.symbol()).to.equal("NEXRELIC");
      expect(await relic.MAX_SUPPLY()).to.equal(10000n);
      expect(await relic.ROYALTY_FEE_BPS()).to.equal(ROYALTY_FEE_BPS);
      expect(await relic.mintFee()).to.equal(MINT_FEE);
      expect(await relic.protocolTreasury()).to.equal(treasury.address);
      expect(await relic.prizeEscrow()).to.equal(escrow.address);
      expect(await relic.circuitVerifier()).to.equal(verifierSigner.address);
      expect(await relic.totalSupply()).to.equal(0n);
    });

    it("should revert if initialized with zero addresses", async function () {
      await expect(
        Relic.deploy(ethers.ZeroAddress, escrow.address, verifierSigner.address)
      ).to.be.revertedWith("Invalid treasury");

      await expect(
        Relic.deploy(treasury.address, ethers.ZeroAddress, verifierSigner.address)
      ).to.be.revertedWith("Invalid escrow");

      await expect(
        Relic.deploy(treasury.address, escrow.address, ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid verifier");
    });
  });

  describe("2. EIP-2981 Royalty Standard Enforcement", function () {
    it("should support IERC2981 and IERC721 interfaces", async function () {
      const IERC721_ID = "0x80ac58cd";
      const IERC2981_ID = "0x2a55205a";

      expect(await relic.supportsInterface(IERC721_ID)).to.be.true;
      expect(await relic.supportsInterface(IERC2981_ID)).to.be.true;
    });

    it("should return exact 3.0% royalty directed to protocol treasury", async function () {
      const salePrice = ethers.parseEther("10"); // 10 OKB sale on OKX NFT Marketplace
      const expectedRoyalty = (salePrice * ROYALTY_FEE_BPS) / BPS_DENOMINATOR; // 0.3 OKB

      const [receiver, royaltyAmount] = await relic.royaltyInfo(1, salePrice);
      expect(receiver).to.equal(treasury.address);
      expect(royaltyAmount).to.equal(expectedRoyalty);
    });

    it("should allow owner to update royalty splits and update royaltyInfo", async function () {
      await expect(relic.connect(owner).setRoyaltySplits(player2.address, player2.address))
        .to.emit(relic, "RoyaltySplitsUpdated")
        .withArgs(player2.address, player2.address);

      const [receiver] = await relic.royaltyInfo(1, ethers.parseEther("1"));
      expect(receiver).to.equal(player2.address);
    });
  });

  describe("3. Voucher-Gated Minting & Micro-Mint Fee", function () {
    it("should allow verified champion to mint relic with exact $0.50 OKB fee", async function () {
      const voucher = await createRelicVoucher({
        player: champion.address,
        gameType: 1, // Chess
        winningMove: "Qxf7#",
      });

      const escrowBalanceBefore = await ethers.provider.getBalance(escrow.address);

      const tx = await relic.connect(champion).mintRelic(
        voucher.matchId,
        voucher.gameType,
        voucher.winningMove,
        voucher.signature,
        { value: MINT_FEE }
      );

      await expect(tx)
        .to.emit(relic, "RelicMinted")
        .withArgs(1, champion.address, voucher.matchId, voucher.gameType, voucher.winningMove);

      const escrowBalanceAfter = await ethers.provider.getBalance(escrow.address);
      expect(escrowBalanceAfter - escrowBalanceBefore).to.equal(MINT_FEE);

      expect(await relic.balanceOf(champion.address)).to.equal(1n);
      expect(await relic.ownerOf(1)).to.equal(champion.address);
      expect(await relic.totalSupply()).to.equal(1n);
      expect(await relic.claimedMatches(voucher.matchId)).to.be.true;
    });

    it("should reject minting if fee is insufficient", async function () {
      const voucher = await createRelicVoucher({});
      await expect(
        relic.connect(champion).mintRelic(
          voucher.matchId,
          voucher.gameType,
          voucher.winningMove,
          voucher.signature,
          { value: ethers.parseEther("0.01") } // Less than 0.05
        )
      ).to.be.revertedWith("Insufficient Mint Fee");
    });

    it("should reject non-winner trying to use voucher", async function () {
      // Voucher signed for champion, but attacker calls
      const voucher = await createRelicVoucher({ player: champion.address });
      await expect(
        relic.connect(attacker).mintRelic(
          voucher.matchId,
          voucher.gameType,
          voucher.winningMove,
          voucher.signature,
          { value: MINT_FEE }
        )
      ).to.be.revertedWith("Invalid Win Voucher Signature");
    });

    it("should reject forged voucher signature", async function () {
      const voucher = await createRelicVoucher({ signer: attacker });
      await expect(
        relic.connect(champion).mintRelic(
          voucher.matchId,
          voucher.gameType,
          voucher.winningMove,
          voucher.signature,
          { value: MINT_FEE }
        )
      ).to.be.revertedWith("Invalid Win Voucher Signature");
    });

    it("should reject duplicate mint for the same matchId", async function () {
      const voucher = await createRelicVoucher({});
      await relic.connect(champion).mintRelic(
        voucher.matchId,
        voucher.gameType,
        voucher.winningMove,
        voucher.signature,
        { value: MINT_FEE }
      );

      await expect(
        relic.connect(champion).mintRelic(
          voucher.matchId,
          voucher.gameType,
          voucher.winningMove,
          voucher.signature,
          { value: MINT_FEE }
        )
      ).to.be.revertedWith("Relic Already Minted for Match");
    });
  });

  describe("4. 7-Day Sprint Fee Waiver Utility", function () {
    it("should return false before mint and true after holding a relic", async function () {
      expect(await relic.isRelicHolder(champion.address)).to.be.false;

      const voucher = await createRelicVoucher({ player: champion.address });
      await relic.connect(champion).mintRelic(
        voucher.matchId,
        voucher.gameType,
        voucher.winningMove,
        voucher.signature,
        { value: MINT_FEE }
      );

      expect(await relic.isRelicHolder(champion.address)).to.be.true;
    });
  });

  describe("5. Dynamic 100% On-Chain SVG & TokenURI", function () {
    it("should render valid base64 metadata with embedded SVG displaying match details", async function () {
      const voucher = await createRelicVoucher({
        player: champion.address,
        gameType: 1, // Chess
        winningMove: "Rxf8#",
      });

      await relic.connect(champion).mintRelic(
        voucher.matchId,
        voucher.gameType,
        voucher.winningMove,
        voucher.signature,
        { value: MINT_FEE }
      );

      const uri = await relic.tokenURI(1);
      expect(uri).to.include("data:application/json;base64,");

      // Decode Base64 JSON
      const jsonBase64 = uri.replace("data:application/json;base64,", "");
      const jsonStr = Buffer.from(jsonBase64, "base64").toString("utf-8");
      const metadata = JSON.parse(jsonStr);

      expect(metadata.name).to.equal("NexPlay Genesis Relic #1");
      expect(metadata.image).to.include("data:image/svg+xml;base64,");

      // Verify attributes
      const gameAttr = metadata.attributes.find((a) => a.trait_type === "Game");
      expect(gameAttr.value).to.equal("Chess");

      const championAttr = metadata.attributes.find((a) => a.trait_type === "Champion");
      expect(championAttr.value.toLowerCase()).to.equal(champion.address.toLowerCase());

      const moveAttr = metadata.attributes.find((a) => a.trait_type === "Winning Notation");
      expect(moveAttr.value).to.equal("Rxf8#");

      // Decode Base64 SVG
      const svgBase64 = metadata.image.replace("data:image/svg+xml;base64,", "");
      const svgStr = Buffer.from(svgBase64, "base64").toString("utf-8");

      expect(svgStr).to.include("<svg");
      expect(svgStr).to.include("#1 Chess");
      expect(svgStr).to.include("Rxf8#");
      expect(svgStr).to.include("OKX X LAYER");
      expect(svgStr).to.include("CHAMPION:");
      expect(svgStr).to.include("TIMESTAMP:");
      expect(svgStr).to.include("TAPEOUT DIGITAL CIRCUIT CERTIFIED");
      expect(svgStr).to.include('pattern id="board"');
      expect(svgStr).to.include("<path d=");
      expect(svgStr).to.include("#D97706"); // Warm Sovereign Amber Gold checkmate stroke
    });

    it("should support mintRelicWithTrajectory with packed coordinate pairs and render vector paths", async function () {
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("TRAJECTORY_MATCH_02"));
      const winningMove = "Qxf7#";
      const chainId = (await ethers.provider.getNetwork()).chainId;

      // Packed coordinate pairs: [c1, r1, c2, r2, ...]
      // Move 1: e2-e4 (4,6 -> 4,4)
      // Move 2: e7-e5 (4,1 -> 4,3)
      // Move 3: Qf3 (3,7 -> 5,5)
      // Move 4: Qxf7# (5,5 -> 5,1)
      const packedTrajectory = new Uint8Array([4, 6, 4, 4, 4, 1, 4, 3, 3, 7, 5, 5, 5, 5, 5, 1]);

      const messageHash = ethers.keccak256(
        ethers.solidityPacked(
          ["address", "bytes32", "uint8", "string", "bytes", "uint256"],
          [champion.address, matchId, 1, winningMove, packedTrajectory, chainId]
        )
      );
      const signature = await verifierSigner.signMessage(ethers.getBytes(messageHash));

      await relic.connect(champion).mintRelicWithTrajectory(
        matchId,
        1,
        winningMove,
        packedTrajectory,
        signature,
        { value: MINT_FEE }
      );

      const uri = await relic.tokenURI(1);
      const jsonBase64 = uri.replace("data:application/json;base64,", "");
      const metadata = JSON.parse(Buffer.from(jsonBase64, "base64").toString("utf-8"));
      const svgStr = Buffer.from(metadata.image.replace("data:image/svg+xml;base64,", ""), "base64").toString("utf-8");

      expect(svgStr).to.include("<path d=");
      expect(svgStr).to.include("TAPEOUT DIGITAL CIRCUIT CERTIFIED");
      expect(svgStr).to.include("#D97706"); // Winning checkmate gold highlight
    });

    it("should revert tokenURI for non-existent token", async function () {
      await expect(relic.tokenURI(9999)).to.be.revertedWith("Token does not exist");
    });
  });

  describe("6. Admin Settings", function () {
    it("should allow owner to update mint fee", async function () {
      const newFee = ethers.parseEther("0.1");
      await expect(relic.connect(owner).setMintFee(newFee))
        .to.emit(relic, "MintFeeUpdated")
        .withArgs(newFee);
      expect(await relic.mintFee()).to.equal(newFee);
    });

    it("should reject non-owner updating mint fee", async function () {
      await expect(
        relic.connect(attacker).setMintFee(ethers.parseEther("1.0"))
      ).to.be.revertedWith("Ownable: caller is not the owner");
    });
  });
});
