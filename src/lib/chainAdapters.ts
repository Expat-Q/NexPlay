import axios from 'axios';
import { ChainConfig, TokenConfig } from './chainRegistry';

export interface RawBalanceResult {
  rawBalance: string;
  formattedBalance: string;
  numericBalance: number;
  status: 'ok' | 'unavailable';
  error?: string;
}

export function formatUnitsBigInt(rawAmount: bigint, decimals: number): { formatted: string; numeric: number } {
  if (rawAmount === BigInt(0)) {
    return { formatted: '0.00', numeric: 0 };
  }

  const divisor = BigInt('1' + '0'.repeat(decimals));
  const integerPart = rawAmount / divisor;
  const remainder = rawAmount % divisor;

  let remainderStr = remainder.toString().padStart(decimals, '0');
  remainderStr = remainderStr.replace(/0+$/, '');

  const fullStr = remainderStr.length > 0 ? `${integerPart}.${remainderStr}` : `${integerPart}`;
  const numeric = Number(rawAmount) / Number(divisor);

  if (numeric >= 1) {
    const formatted = numeric.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 4 });
    return { formatted, numeric };
  }

  if (numeric >= 0.01) {
    return { formatted: numeric.toFixed(4), numeric };
  }

  // Subscript notation for micro balances
  const str = numeric.toFixed(10);
  const match = str.match(/^0\.0(0+)(\d{2,4})/);
  if (match) {
    const zeroCount = match[1].length + 1;
    const digits = match[2];
    const subscripts = ['₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉'];
    const subStr = String(zeroCount).split('').map(d => subscripts[parseInt(d)]).join('');
    return { formatted: `0.0${subStr}${digits}`, numeric };
  }

  return { formatted: numeric.toFixed(6), numeric };
}

export interface IChainBalanceAdapter {
  queryNativeBalance(chain: ChainConfig, address: string): Promise<RawBalanceResult>;
  queryErc20Balance(chain: ChainConfig, token: TokenConfig, address: string): Promise<RawBalanceResult>;
}

export class EvmBalanceAdapter implements IChainBalanceAdapter {
  public async queryNativeBalance(chain: ChainConfig, address: string): Promise<RawBalanceResult> {
    const cleanAddress = address.trim().toLowerCase();

    for (const rpc of chain.rpcUrls) {
      try {
        const res = await axios.post(
          rpc,
          {
            jsonrpc: '2.0',
            id: 1,
            method: 'eth_getBalance',
            params: [cleanAddress, 'latest']
          },
          { timeout: 3000 }
        );

        if (res.data && res.data.result !== undefined && res.data.result !== null) {
          const rawWei = BigInt(res.data.result);
          const { formatted, numeric } = formatUnitsBigInt(rawWei, chain.nativeCurrency.decimals);
          return {
            rawBalance: rawWei.toString(),
            formattedBalance: formatted,
            numericBalance: numeric,
            status: 'ok'
          };
        }
      } catch {
        continue;
      }
    }

    return {
      rawBalance: '0',
      formattedBalance: '0.00',
      numericBalance: 0,
      status: 'unavailable',
      error: `All RPCs failed for chain ${chain.name} (${chain.chainId})`
    };
  }

  public async queryErc20Balance(chain: ChainConfig, token: TokenConfig, address: string): Promise<RawBalanceResult> {
    const cleanUser = address.toLowerCase().replace(/^0x/, '').padStart(64, '0');
    // Function signature: balanceOf(address) -> 0x70a08231
    const data = `0x70a08231${cleanUser}`;

    for (const rpc of chain.rpcUrls) {
      try {
        const res = await axios.post(
          rpc,
          {
            jsonrpc: '2.0',
            id: 1,
            method: 'eth_call',
            params: [
              { to: token.contractAddress, data },
              'latest'
            ]
          },
          { timeout: 3000 }
        );

        if (res.data && res.data.result && res.data.result !== '0x' && res.data.result !== '0x0') {
          const rawUnits = BigInt(res.data.result);
          const { formatted, numeric } = formatUnitsBigInt(rawUnits, token.decimals);
          return {
            rawBalance: rawUnits.toString(),
            formattedBalance: formatted,
            numericBalance: numeric,
            status: 'ok'
          };
        } else if (res.data && (res.data.result === '0x' || res.data.result === '0x0')) {
          return {
            rawBalance: '0',
            formattedBalance: '0.00',
            numericBalance: 0,
            status: 'ok'
          };
        }
      } catch {
        continue;
      }
    }

    return {
      rawBalance: '0',
      formattedBalance: '0.00',
      numericBalance: 0,
      status: 'unavailable',
      error: `All RPCs failed for token ${token.symbol} on ${chain.name}`
    };
  }
}

const evmAdapter = new EvmBalanceAdapter();

export function getAdapterForChain(chain: ChainConfig): IChainBalanceAdapter {
  if (chain.type === 'evm') {
    return evmAdapter;
  }
  throw new Error(`Unsupported chain type: ${chain.type} for chain ${chain.name}`);
}
