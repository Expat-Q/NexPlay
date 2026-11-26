const { expect } = require("chai");
const { ethers } = require("hardhat");

describe("TapeNameResolver (OKX X Layer)", function () {
  let resolver;
  let owner, user1, user2, mockContainer;

  beforeEach(async function () {
    [owner, user1, user2, mockContainer] = await ethers.getSigners();
    const Resolver = await ethers.getContractFactory("TapeNameResolver");
    resolver = await Resolver.deploy();
    await resolver.waitForDeployment();
  });

  describe("1. Registration & Validation", function () {
    it("should allow a user to register a valid .tape name", async function () {
      await expect(resolver.connect(user1).register("alice", ethers.ZeroAddress))
        .to.emit(resolver, "NameRegistered")
        .and.to.emit(resolver, "PrimaryNameSet")
        .withArgs(user1.address, "alice");

      expect(await resolver.resolve("alice")).to.equal(user1.address);
      expect(await resolver.primaryName(user1.address)).to.equal("alice");
    });

    it("should reject names shorter than 3 characters", async function () {
      await expect(
        resolver.connect(user1).register("al", ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid length (3-24 chars)");
    });

    it("should reject names longer than 24 characters", async function () {
      await expect(
        resolver.connect(user1).register("abcdefghijklmnopqrstuvwxy", ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid length (3-24 chars)");
    });

    it("should reject uppercase letters and illegal symbols", async function () {
      await expect(
        resolver.connect(user1).register("Alice", ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid characters (a-z, 0-9, -)");

      await expect(
        resolver.connect(user1).register("ali ce", ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid characters (a-z, 0-9, -)");

      await expect(
        resolver.connect(user1).register("ali_ce", ethers.ZeroAddress)
      ).to.be.revertedWith("Invalid characters (a-z, 0-9, -)");
    });

    it("should allow alphanumeric and hyphens", async function () {
      await resolver.connect(user1).register("pro-gamer-99", ethers.ZeroAddress);
      expect(await resolver.resolve("pro-gamer-99")).to.equal(user1.address);
    });

    it("should reject claiming an already-registered name", async function () {
      await resolver.connect(user1).register("champion", ethers.ZeroAddress);
      await expect(
        resolver.connect(user2).register("champion", ethers.ZeroAddress)
      ).to.be.revertedWith("Name already claimed");
    });
  });

  describe("2. Container & Forward Resolution", function () {
    it("should register with an ERC-6551 container and resolve it", async function () {
      await resolver.connect(user1).register("vault", mockContainer.address);
      expect(await resolver.resolve("vault")).to.equal(user1.address);
      expect(await resolver.resolveContainer("vault")).to.equal(mockContainer.address);
    });

    it("should default container resolution to owner address when container is zero", async function () {
      await resolver.connect(user1).register("vaultless", ethers.ZeroAddress);
      expect(await resolver.resolveContainer("vaultless")).to.equal(user1.address);
    });

    it("should allow owner to update container", async function () {
      await resolver.connect(user1).register("dynamic", ethers.ZeroAddress);
      expect(await resolver.resolveContainer("dynamic")).to.equal(user1.address);

      await resolver.connect(user1).setContainer("dynamic", mockContainer.address);
      expect(await resolver.resolveContainer("dynamic")).to.equal(mockContainer.address);
    });

    it("should reject non-owner updating container", async function () {
      await resolver.connect(user1).register("dynamic2", ethers.ZeroAddress);
      await expect(
        resolver.connect(user2).setContainer("dynamic2", mockContainer.address)
      ).to.be.revertedWith("Caller not name owner");
    });
  });

  describe("3. Reverse Resolution & Primary Names", function () {
    it("should auto-set the first registered name as primary", async function () {
      await resolver.connect(user1).register("first", ethers.ZeroAddress);
      expect(await resolver.primaryName(user1.address)).to.equal("first");

      // Registering a second name does not overwrite primary automatically
      await resolver.connect(user1).register("second", ethers.ZeroAddress);
      expect(await resolver.primaryName(user1.address)).to.equal("first");
    });

    it("should allow user to explicitly set primary name", async function () {
      await resolver.connect(user1).register("first", ethers.ZeroAddress);
      await resolver.connect(user1).register("second", ethers.ZeroAddress);

      await resolver.connect(user1).setPrimaryName("second");
      expect(await resolver.primaryName(user1.address)).to.equal("second");
    });

    it("should reject setting primary name to a name the user does not own", async function () {
      await resolver.connect(user1).register("user1name", ethers.ZeroAddress);
      await expect(
        resolver.connect(user2).setPrimaryName("user1name")
      ).to.be.revertedWith("Caller not name owner");
    });
  });

  describe("4. Ownership Transfer", function () {
    it("should allow owner to transfer name", async function () {
      await resolver.connect(user1).register("legend", ethers.ZeroAddress);
      expect(await resolver.resolve("legend")).to.equal(user1.address);
      expect(await resolver.primaryName(user1.address)).to.equal("legend");

      await resolver.connect(user1).transferName("legend", user2.address);
      expect(await resolver.resolve("legend")).to.equal(user2.address);
      expect(await resolver.primaryName(user1.address)).to.equal("");
      expect(await resolver.primaryName(user2.address)).to.equal("legend");
    });

    it("should reject transfer from non-owner or to zero address", async function () {
      await resolver.connect(user1).register("legend2", ethers.ZeroAddress);
      await expect(
        resolver.connect(user2).transferName("legend2", user2.address)
      ).to.be.revertedWith("Caller not name owner");

      await expect(
        resolver.connect(user1).transferName("legend2", ethers.ZeroAddress)
      ).to.be.revertedWith("New owner is zero address");
    });
  });

  describe("5. Text Records", function () {
    it("should allow owner to set and read text records", async function () {
      await resolver.connect(user1).register("creator", ethers.ZeroAddress);
      await resolver.connect(user1).setTextRecord("creator", "avatar", "https://ipfs.io/ipfs/QmXyz");
      await resolver.connect(user1).setTextRecord("creator", "twitter", "@nexplay_hero");
      await resolver.connect(user1).setTextRecord("creator", "realm", "pudgy");

      expect(await resolver.getTextRecord("creator", "avatar")).to.equal("https://ipfs.io/ipfs/QmXyz");
      expect(await resolver.getTextRecord("creator", "twitter")).to.equal("@nexplay_hero");
      expect(await resolver.getTextRecord("creator", "realm")).to.equal("pudgy");
    });

    it("should reject non-owner setting text records", async function () {
      await resolver.connect(user1).register("creator2", ethers.ZeroAddress);
      await expect(
        resolver.connect(user2).setTextRecord("creator2", "avatar", "hacked")
      ).to.be.revertedWith("Caller not name owner");
    });
  });
});
