/**
 * SetupViewModel
 * Data contract for Guild / Community Server Setup & NFT Gating Configuration
 */
class SetupViewModel {
  constructor({
    viewState = 'summary', // 'summary' | 'configured' | 'verified' | 'error'
    guildId = null,
    guildName = 'Discord Community',
    setupComplete = false,
    gameChannelId = null,
    announcementChannelId = null,
    hostRoleId = null,
    gladiatorRoleId = null,
    centurionRoleId = null,
    nftGate = {
      enabled: false,
      chainId: 8453,
      chainName: 'Base Mainnet',
      contractAddress: null,
      standard: 'ERC721',
      tokenId: null,
      minBalance: 1,
      roleId: null,
    },
    verificationResult = null,
    message = null,
    updatedField = null,
  } = {}) {
    this.type = 'setup';
    this.viewState = viewState;
    this.guildId = guildId;
    this.guildName = guildName;
    this.setupComplete = Boolean(setupComplete);
    this.gameChannelId = gameChannelId;
    this.announcementChannelId = announcementChannelId;
    this.hostRoleId = hostRoleId;
    this.gladiatorRoleId = gladiatorRoleId;
    this.centurionRoleId = centurionRoleId;
    this.nftGate = nftGate;
    this.verificationResult = verificationResult;
    this.message = message;
    this.updatedField = updatedField;
  }

  toJSON() {
    return {
      viewState: this.viewState,
      guildId: this.guildId,
      guildName: this.guildName,
      setupComplete: this.setupComplete,
      gameChannelId: this.gameChannelId,
      announcementChannelId: this.announcementChannelId,
      hostRoleId: this.hostRoleId,
      gladiatorRoleId: this.gladiatorRoleId,
      centurionRoleId: this.centurionRoleId,
      nftGate: this.nftGate,
      verificationResult: this.verificationResult,
      message: this.message,
      updatedField: this.updatedField,
    };
  }
}

SetupViewModel.SetupViewModel = SetupViewModel;
module.exports = SetupViewModel;
