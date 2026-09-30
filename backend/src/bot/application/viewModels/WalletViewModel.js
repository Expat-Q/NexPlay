/**
 * WalletViewModel - Platform-agnostic view model for Wallet & Balances
 * Pure data contract with no Discord/Telegram or DB dependencies.
 */
class WalletViewModel {
  /**
   * @param {Object} data
   * @param {string} data.userId
   * @param {string} data.username
   * @param {string} [data.walletAddress=null]
   * @param {boolean} [data.isLinked=false]
   * @param {string} [data.linkUrl=null]
   * @param {Object} [data.balances={}]
   * @param {string} [data.balances.eth='0.00']
   * @param {string} [data.balances.usdc='0.00']
   * @param {number} [data.balances.xp=0]
   * @param {string} [data.depositAddress=null]
   * @param {Array<{txHash: string, type: string, amount: string, timestamp: string}>} [data.recentTransactions=[]]
   */
  constructor({
    userId,
    username,
    walletAddress = null,
    isLinked = false,
    linkUrl = null,
    balances = {},
    depositAddress = null,
    recentTransactions = [],
  }) {
    this.userId = userId;
    this.username = username;
    this.walletAddress = walletAddress;
    this.isLinked = isLinked || !!walletAddress;
    this.linkUrl = linkUrl;
    this.balances = {
      eth: balances.eth || '0.00',
      usdc: balances.usdc || '0.00',
      xp: balances.xp || 0,
    };
    this.depositAddress = depositAddress || walletAddress;
    this.recentTransactions = recentTransactions;
  }

  get truncatedAddress() {
    if (!this.walletAddress) return 'Not Connected';
    if (this.walletAddress.length < 10) return this.walletAddress;
    return `${this.walletAddress.slice(0, 6)}...${this.walletAddress.slice(-4)}`;
  }

  toJSON() {
    return {
      userId: this.userId,
      username: this.username,
      walletAddress: this.walletAddress,
      isLinked: this.isLinked,
      linkUrl: this.linkUrl,
      balances: this.balances,
      depositAddress: this.depositAddress,
      recentTransactions: this.recentTransactions,
      truncatedAddress: this.truncatedAddress,
    };
  }
}

module.exports = WalletViewModel;
