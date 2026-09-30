import { ChainConfig, TokenConfig } from './chainRegistry';

export interface ITokenDiscoveryProvider {
  getTokensToQuery(chain: ChainConfig, address: string): Promise<TokenConfig[]>;
}

export class ConfiguredAndIndexedTokenDiscoveryProvider implements ITokenDiscoveryProvider {
  public async getTokensToQuery(chain: ChainConfig, address: string): Promise<TokenConfig[]> {
    const tokens: TokenConfig[] = [];
    const seenContracts = new Set<string>();

    // 1. Include configured tokens as baseline fallback
    if (Array.isArray(chain.configuredTokens)) {
      for (const token of chain.configuredTokens) {
        const lower = token.contractAddress.toLowerCase();
        if (!seenContracts.has(lower)) {
          seenContracts.add(lower);
          tokens.push({
            ...token,
            isConfigured: true
          });
        }
      }
    }

    // 2. Future extensibility: If an on-chain indexer or scanner is configured via ENV,
    // discovered tokens are dynamically appended here without modifying balanceEngine logic.

    return tokens;
  }
}

export const defaultTokenDiscoveryProvider = new ConfiguredAndIndexedTokenDiscoveryProvider();
