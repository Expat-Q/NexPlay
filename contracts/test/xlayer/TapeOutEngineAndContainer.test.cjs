const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("TapeOutCircuitEngine & TapeOutContainer (OKX X Layer)", function () {
  let CircuitEngine, circuitEngine;
  let Container, container;
  let Registry, registry;
  let MockNFT, mockNft;
  let MockUSDT, mockUsdt;
  let owner, referee, player1, player2, attacker;

  beforeEach(async function () {
    [owner, referee, player1, player2, attacker] = await ethers.getSigners();

    // 1. Deploy TapeOutCircuitEngine
    CircuitEngine = await ethers.getContractFactory("TapeOutCircuitEngine");
    circuitEngine = await CircuitEngine.deploy();
    await circuitEngine.waitForDeployment();

    // 2. Deploy MockNFT (Genesis Relic / Tournament Trophy stand-in)
    const RelicFactory = await ethers.getContractFactory("NexPlayGenesisRelic");
    mockNft = await RelicFactory.deploy(owner.address, referee.address, referee.address);
    await mockNft.waitForDeployment();

    // 3. Deploy MockUSDT
    const UsdtFactory = await ethers.getContractFactory("contracts/src/xlayer/MockUSDT.sol:MockUSDT");
    mockUsdt = await UsdtFactory.deploy();
    await mockUsdt.waitForDeployment();

    // 4. Deploy TapeOutRegistry
    Registry = await ethers.getContractFactory("TapeOutRegistry");
    registry = await Registry.deploy();
    await registry.waitForDeployment();

    // 5. Deploy Standalone TapeOutContainer bound to MockNFT tokenId 1
    const chainId = (await ethers.provider.getNetwork()).chainId;
    Container = await ethers.getContractFactory("TapeOutContainer");
    container = await Container.deploy(
      chainId,
      await mockNft.getAddress(),
      1n, // Token ID 1
      referee.address
    );
    await container.waitForDeployment();
  });

  describe("1. TapeOutCircuitEngine: Universal Primitive Gates", function () {
    it("should export the permanent CIRCUIT_ID constant", async function () {
      const expectedCircuitId = ethers.keccak256(ethers.toUtf8Bytes("NEXPLAY_REFEREE_CIRCUIT_V1"));
      expect(await circuitEngine.CIRCUIT_ID()).to.equal(expectedCircuitId);
      expect(await circuitEngine.CIRCUIT_NAME()).to.equal("NEXPLAY_REFEREE_CIRCUIT_V1");
    });

    it("should verify NAND gate truth table (universal computation base)", async function () {
      expect(await circuitEngine.nandGate(false, false)).to.be.true;
      expect(await circuitEngine.nandGate(false, true)).to.be.true;
      expect(await circuitEngine.nandGate(true, false)).to.be.true;
      expect(await circuitEngine.nandGate(true, true)).to.be.false;
    });

    it("should verify NOT gate synthesized from NAND", async function () {
      expect(await circuitEngine.notGate(false)).to.be.true;
      expect(await circuitEngine.notGate(true)).to.be.false;
    });

    it("should verify AND gate synthesized from NAND", async function () {
      expect(await circuitEngine.andGate(false, false)).to.be.false;
      expect(await circuitEngine.andGate(false, true)).to.be.false;
      expect(await circuitEngine.andGate(true, false)).to.be.false;
      expect(await circuitEngine.andGate(true, true)).to.be.true;
    });

    it("should verify OR gate synthesized via De Morgan NAND logic", async function () {
      expect(await circuitEngine.orGate(false, false)).to.be.false;
      expect(await circuitEngine.orGate(false, true)).to.be.true;
      expect(await circuitEngine.orGate(true, false)).to.be.true;
      expect(await circuitEngine.orGate(true, true)).to.be.true;
    });

    it("should verify NOR gate", async function () {
      expect(await circuitEngine.norGate(false, false)).to.be.true;
      expect(await circuitEngine.norGate(false, true)).to.be.false;
      expect(await circuitEngine.norGate(true, false)).to.be.false;
      expect(await circuitEngine.norGate(true, true)).to.be.false;
    });

    it("should verify XOR gate synthesized from 4 NAND primitives", async function () {
      expect(await circuitEngine.xorGate(false, false)).to.be.false;
      expect(await circuitEngine.xorGate(false, true)).to.be.true;
      expect(await circuitEngine.xorGate(true, false)).to.be.true;
      expect(await circuitEngine.xorGate(true, true)).to.be.false;
    });
  });

  describe("2. TapeOutCircuitEngine: LATCH Memory State Elements", function () {
    it("should verify SR-Latch state transitions and retention", async function () {
      // Set: sBar=0, rBar=1 -> Q=true
      expect(await circuitEngine.srLatch(false, true, false)).to.be.true;
      // Reset: sBar=1, rBar=0 -> Q=false
      expect(await circuitEngine.srLatch(true, false, true)).to.be.false;
      // Retain: sBar=1, rBar=1 -> returns currentQ
      expect(await circuitEngine.srLatch(true, true, true)).to.be.true;
      expect(await circuitEngine.srLatch(true, true, false)).to.be.false;
    });

    it("should verify D-Latch transparent data gating", async function () {
      // Enable = true: passes data through
      expect(await circuitEngine.dLatch(true, true, false)).to.be.true;
      expect(await circuitEngine.dLatch(false, true, true)).to.be.false;
      // Enable = false: holds previous state
      expect(await circuitEngine.dLatch(true, false, false)).to.be.false;
      expect(await circuitEngine.dLatch(false, false, true)).to.be.true;
    });
  });

  describe("3. TapeOutCircuitEngine: Verification Signals & Netlist Evaluation", function () {
    const matchHash = ethers.keccak256(ethers.toUtf8Bytes("TEST_MATCH_CIRCUIT_01"));

    it("should accept match when all 4 verification signals are high", async function () {
      // Signals 0, 1, 2, 3 all high = 0b1111 = 15
      const signals = 15;
      expect(await circuitEngine.evaluateSignals(signals)).to.be.true;

      const circuitId = await circuitEngine.CIRCUIT_ID();

      await expect(circuitEngine.evaluateMatchNetlist(matchHash, signals))
        .to.emit(circuitEngine, "CircuitTapedOut")
        .withArgs(circuitId, matchHash, true);

      expect(await circuitEngine.isMatchTapedOut(matchHash)).to.be.true;
      expect(await circuitEngine.latchedCircuitState(matchHash)).to.be.true;
    });

    it("should reject match when any verification signal is low", async function () {
      // Bit 0 missing (e.g. checkmate not verified): 0b1110 = 14
      expect(await circuitEngine.evaluateSignals(14)).to.be.false;

      // Bit 1 missing (seated participant invalid): 0b1101 = 13
      expect(await circuitEngine.evaluateSignals(13)).to.be.false;

      // Bit 2 missing (time integrity compromised): 0b1011 = 11
      expect(await circuitEngine.evaluateSignals(11)).to.be.false;

      // Bit 3 missing (board hash missing): 0b0111 = 7
      expect(await circuitEngine.evaluateSignals(7)).to.be.false;

      const badMatch = ethers.keccak256(ethers.toUtf8Bytes("BAD_MATCH"));
      const circuitId = await circuitEngine.CIRCUIT_ID();

      await expect(circuitEngine.evaluateMatchNetlist(badMatch, 14))
        .to.emit(circuitEngine, "CircuitTapedOut")
        .withArgs(circuitId, badMatch, false);

      expect(await circuitEngine.isMatchTapedOut(badMatch)).to.be.false;
    });

    it("should support boolean flag overload for evaluateMatchNetlist", async function () {
      const match2 = ethers.keccak256(ethers.toUtf8Bytes("TEST_MATCH_02"));
      await circuitEngine["evaluateMatchNetlist(bytes32,bool,bool,bool,bool)"](
        match2,
        true, // checkmate
        true, // participants
        true, // time
        true  // boardHash
      );
      expect(await circuitEngine.isMatchTapedOut(match2)).to.be.true;
    });
  });

  describe("4. TapeOutContainer (ERC-6551 Token Bound Account)", function () {
    let containerAddress;

    beforeEach(async function () {
      containerAddress = await container.getAddress();

      // Mint Relic #1 to player1 so player1 is the token owner
      const chainId = (await ethers.provider.getNetwork()).chainId;
      const matchId = ethers.keccak256(ethers.toUtf8Bytes("RELIC_1"));
      const msgHash = ethers.keccak256(
        ethers.solidityPacked(
          ["address", "bytes32", "uint8", "string", "uint256"],
          [player1.address, matchId, 1, "Qxf7#", chainId]
        )
      );
      const sig = await referee.signMessage(ethers.getBytes(msgHash));

      await mockNft.connect(player1).mintRelic(matchId, 1, "Qxf7#", sig, {
        value: ethers.parseEther("0.05"),
      });

      expect(await mockNft.ownerOf(1)).to.equal(player1.address);
    });

    it("should implement ERC-6551 token() and owner() correctly", async function () {
      const chainId = (await ethers.provider.getNetwork()).chainId;
      const [boundChain, boundContract, boundTokenId] = await container.token();

      expect(boundChain).to.equal(chainId);
      expect(boundContract).to.equal(await mockNft.getAddress());
      expect(boundTokenId).to.equal(1n);

      expect(await container.owner()).to.equal(player1.address);
    });

    it("should support IERC165, IERC6551Account, and IERC721Receiver", async function () {
      const IERC165_ID = "0x01ffc9a7";
      const IERC6551_ACCOUNT_ID = "0x6fbfc850";
      const IERC721_RECEIVER_ID = "0x150b7a02";

      expect(await container.supportsInterface(IERC165_ID)).to.be.true;
      expect(await container.supportsInterface(IERC6551_ACCOUNT_ID)).to.be.true;
      expect(await container.supportsInterface(IERC721_RECEIVER_ID)).to.be.true;
    });

    it("should validate signer for owner and designated referee", async function () {
      const VALID_SIGNER_MAGIC = "0x523e3260";
      const INVALID_SIGNER = "0xffffffff";

      // Owner (player1) is valid
      expect(await container.isValidSigner(player1.address, "0x")).to.equal(VALID_SIGNER_MAGIC);
      // Referee is valid
      expect(await container.isValidSigner(referee.address, "0x")).to.equal(VALID_SIGNER_MAGIC);
      // Attacker is invalid
      expect(await container.isValidSigner(attacker.address, "0x")).to.equal(INVALID_SIGNER);
    });

    it("should receive and hold native OKB and ERC-20 tokens", async function () {
      // Send 1.5 OKB to container
      await owner.sendTransaction({
        to: containerAddress,
        value: ethers.parseEther("1.5"),
      });
      expect(await ethers.provider.getBalance(containerAddress)).to.equal(ethers.parseEther("1.5"));

      // Send 500 USDT to container
      await mockUsdt.transfer(containerAddress, ethers.parseUnits("500", 6));
      expect(await mockUsdt.balanceOf(containerAddress)).to.equal(ethers.parseUnits("500", 6));
    });

    it("should allow token owner to execute calls and release payouts", async function () {
      // Fund container with 2.0 OKB
      await owner.sendTransaction({
        to: containerAddress,
        value: ethers.parseEther("2.0"),
      });

      const recipientBalanceBefore = await ethers.provider.getBalance(player2.address);

      // Owner executes call to send 1.0 OKB to player2
      await expect(
        container.connect(player1).executeCall(player2.address, ethers.parseEther("1.0"), "0x")
      )
        .to.emit(container, "CallExecuted")
        .withArgs(player2.address, ethers.parseEther("1.0"), "0x");

      const recipientBalanceAfter = await ethers.provider.getBalance(player2.address);
      expect(recipientBalanceAfter - recipientBalanceBefore).to.equal(ethers.parseEther("1.0"));
      expect(await container.state()).to.equal(1n);
    });

    it("should allow designated referee to execute calls for tournament prize distribution", async function () {
      // Fund container with 500 USDT
      await mockUsdt.transfer(containerAddress, ethers.parseUnits("500", 6));

      // Referee executes transfer of 500 USDT to winner player1
      const transferData = mockUsdt.interface.encodeFunctionData("transfer", [
        player1.address,
        ethers.parseUnits("500", 6),
      ]);

      await container.connect(referee).executeCall(await mockUsdt.getAddress(), 0, transferData);

      expect(await mockUsdt.balanceOf(player1.address)).to.equal(ethers.parseUnits("500", 6));
      expect(await mockUsdt.balanceOf(containerAddress)).to.equal(0n);
    });

    it("should reject unauthorized callers from executing calls", async function () {
      await owner.sendTransaction({
        to: containerAddress,
        value: ethers.parseEther("1.0"),
      });

      await expect(
        container.connect(attacker).executeCall(attacker.address, ethers.parseEther("1.0"), "0x")
      ).to.be.revertedWith("TapeOutContainer: unauthorized");
    });

    it("should allow owner to update designated referee", async function () {
      await expect(container.connect(player1).setDesignatedReferee(player2.address))
        .to.emit(container, "RefereeUpdated")
        .withArgs(referee.address, player2.address);

      expect(await container.designatedReferee()).to.equal(player2.address);

      await expect(
        container.connect(attacker).setDesignatedReferee(attacker.address)
      ).to.be.revertedWith("TapeOutContainer: only owner");
    });
  });

  describe("5. TapeOutRegistry: Deterministic TBA Deployment", function () {
    it("should compute deterministic TBA address and deploy account", async function () {
      const chainId = (await ethers.provider.getNetwork()).chainId;
      const containerImpl = await container.getAddress();
      const nftAddress = await mockNft.getAddress();
      const salt = 42n;

      const predictedAddress = await registry.account(
        containerImpl,
        chainId,
        nftAddress,
        2n,
        salt
      );
      expect(predictedAddress).to.not.equal(ethers.ZeroAddress);

      // Deploy through registry
      const tx = await registry.createAccount(
        containerImpl,
        chainId,
        nftAddress,
        2n,
        salt,
        "0x"
      );

      await expect(tx)
        .to.emit(registry, "AccountCreated")
        .withArgs(predictedAddress, containerImpl, chainId, nftAddress, 2n, salt);

      // Deployed contract code exists at predicted address
      const code = await ethers.provider.getCode(predictedAddress);
      expect(code).to.not.equal("0x");
    });
  });
});
