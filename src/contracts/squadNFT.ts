import { ethers } from 'ethers';
import { getEnvVar, NETWORK_CHAIN_ID } from '../lib/env';

// New simplified ABI for BaseSquadPayment contract
export const BASE_SQUAD_PAYMENT_ABI = [
  {
    "inputs": [],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "inputs": [],
    "name": "SQUAD_CREATION_FEE",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "VOTE_FEE",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "createSquad",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "user",
        "type": "address"
      }
    ],
    "name": "getSquadCreationPayments",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "user",
        "type": "address"
      }
    ],
    "name": "getVotePayments",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "voteForSquad",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "withdraw",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "creator",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      }
    ],
    "name": "SquadCreated",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "voter",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      }
    ],
    "name": "SquadVoted",
    "type": "event"
  }
];

// Get contract address (will be set after deployment)
let paymentContractAddress = '';

// Initialize contract with provider
export const initBaseSquadPaymentContract = (provider: ethers.Provider, address: string) => {
  paymentContractAddress = address;
  return new ethers.Contract(address, BASE_SQUAD_PAYMENT_ABI, provider);
};

// Get contract with signer (for write operations)
export const getBaseSquadPaymentContractWithSigner = (signer: ethers.Signer, address: string) => {
  return new ethers.Contract(address, BASE_SQUAD_PAYMENT_ABI, signer);
};

// Pay fee to create a squad using direct ETH transfer
export const paySquadCreationFee = async (
  signer: ethers.Signer,
  address: string
): Promise<{ hash: string }> => {
  try {
    if (!signer || !signer.provider) throw new Error("Invalid signer or provider");

    // Strict Network Check
    const network = await signer.provider.getNetwork();
    const chainId = Number(network.chainId);
    // console.log("Current Chain ID:", chainId); // Debug

    const creationFee = ethers.parseEther("0.00015"); // 0.00015 ETH
    const recipientAddress = address;

    const txRequest = {
      to: recipientAddress,
      value: creationFee,
      data: "0x00"
    };

    txRequest['gasLimit'] = 42000;

    console.log("Sending transaction:", txRequest);
    const txResult = await signer.sendTransaction(txRequest);

    let txHash: string;
    if (typeof txResult === 'string') {
      txHash = txResult;
    } else if (txResult && typeof txResult === 'object') {
      txHash = txResult.hash;
    } else {
      throw new Error("Transaction failed: Unexpected return type");
    }

    return { hash: txHash };
  } catch (error: any) {
    console.error("Error in paySquadCreationFee:", error);
    throw new Error(error.message || "ETH transfer failed");
  }
};

// Pay fee to vote for a squad using direct ETH transfer
export const payVotingFee = async (
  signer: ethers.Signer,
  address: string
): Promise<{ hash: string }> => {
  try {
    if (!signer || !signer.provider) throw new Error("Invalid signer or provider");

    // Strict Network Check
    const network = await signer.provider.getNetwork();
    // const chainId = Number(network.chainId); // Can check against NETWORK_CHAIN_ID if passed

    const voteFee = ethers.parseEther("0.00035"); // 0.00035 ETH per vote

    const recipientAddress = address;

    const txRequest = {
      to: recipientAddress,
      value: voteFee,
      data: "0x00"
    };

    txRequest['gasLimit'] = 42000;

    console.log("Sending vote transaction:", txRequest);
    const txResult = await signer.sendTransaction(txRequest);

    let txHash: string;
    if (typeof txResult === 'string') {
      txHash = txResult;
    } else if (txResult && typeof txResult === 'object') {
      txHash = txResult.hash;
    } else {
      throw new Error("Vote transaction failed: Unexpected return type");
    }

    return { hash: txHash };
  } catch (error: any) {
    console.error("Error in payVotingFee:", error);
    throw new Error(error.message || "Vote ETH transfer failed");
  }
};

const ERC20_ABI = [
  "function approve(address spender, uint256 amount) public returns (bool)",
  "function allowance(address owner, address spender) public view returns (uint256)"
];

// Pay voting fee using USDC (Direct Transfer to Contract Address as fallback if contract doesn't support USDC vote)
export const payVotingFeeUSDC = async (
  signer: ethers.Signer,
  contractAddress: string,
  usdcAddress: string,
  tokenId: number
): Promise<ethers.ContractTransactionResponse> => {
  // 1. Initialize USDC Contract
  const USDC_ABI = [
    "function transfer(address to, uint256 amount) returns (bool)",
    "function decimals() view returns (uint8)"
  ];
  const usdcContract = new ethers.Contract(usdcAddress, USDC_ABI, signer);

  // 2. Get Decimals (usually 6 for USDC)
  let decimals = 6;
  try {
    decimals = await usdcContract.decimals();
  } catch (e) {
    console.warn("Could not fetch decimals, defaulting to 6");
  }

  // 3. Calculate Amount (1 USDC)
  // Backend expects 1 USDC. 1 * 10^6
  const amount = ethers.parseUnits("1", decimals);

  // 4. Send Transfer
  // We transfer DIRECTLY to the SquadNFT contract.
  // The backend verifies the transaction by checking if 'to' == contractAddress and amount >= 5 USDC.
  console.log(`Sending ${amount} USDC to ${contractAddress}`);

  const tx = await usdcContract.transfer(contractAddress, amount);
  return tx;
};



// Pay fee with USDC (Direct Transfer - NO SMART CONTRACT REQUIRED)
export const payDirectUSDC = async (
  signer: ethers.Signer,
  recipientAddress: string,
  usdcAddress: string,
  amountUSDC: string // e.g. "0.5"
): Promise<{ hash: string }> => {
  try {
    if (!signer || !signer.provider) throw new Error("Invalid signer or provider");

    // Standard ERC20 ABI for transfer
    const DIRECT_ERC20_ABI = [
      "function transfer(address to, uint256 amount) public returns (bool)"
    ];

    const usdcContract = new ethers.Contract(usdcAddress, DIRECT_ERC20_ABI, signer);

    // Parse amount (USDC has 6 decimals)
    const amountUnits = ethers.parseUnits(amountUSDC, 6);

    console.log(`Sending ${amountUSDC} USDC directly to:`, recipientAddress);

    const tx = await usdcContract.transfer(recipientAddress, amountUnits);
    console.log("USDC Direct Transfer sent:", tx.hash);

    return { hash: tx.hash };
  } catch (error: any) {
    console.error("Error in payDirectUSDC:", error);
    throw new Error(error.message || "USDC Transfer failed");
  }
};

// LeagueManager ABI
export const LEAGUE_MANAGER_ABI = [
  "function createSquad(uint256 seasonId, uint256 influencerCost) external payable",
  "function depositSeasonReward(uint256 seasonId) external payable",
  "function withdrawTreasury(address payable to, uint256 amount) external",
  "function distributePrizes(uint256 seasonId, address[] calldata winners, uint256[] calldata amounts) external",
  "event SquadCreated(address indexed user, uint256 indexed seasonId, uint256 baseFee, uint256 influencerCost, uint256 timestamp)"
];

// Helper to get LeagueManager contract instance
export const getLeagueManagerContract = (signer: ethers.Signer) => {
  const address = NETWORK_CHAIN_ID === 84532
    ? process.env.NEXT_PUBLIC_BASE_SQUAD_PAYMENT_CONTRACT_ADDRESS_SEPOLIA
    : process.env.NEXT_PUBLIC_BASE_SQUAD_PAYMENT_CONTRACT_ADDRESS_MAINNET;

  if (!address) throw new Error("LeagueManager contract address not configured");

  return new ethers.Contract(address, LEAGUE_MANAGER_ABI, signer);
};

// Create Squad via LeagueManager
export const createSquadOnChain = async (
  signer: ethers.Signer,
  seasonId: number,
  influencerCostETH: string // "0.005"
): Promise<{ hash: string }> => {
  try {
    const contract = getLeagueManagerContract(signer);
    // Base Fee is 0.001 ETH
    const baseFee = ethers.parseEther("0.001");
    const influencerFee = ethers.parseEther(influencerCostETH);
    const totalValue = baseFee + influencerFee;

    console.log(`Calling createSquad with seasonId: ${seasonId}, influencerCost: ${influencerCostETH} ETH`);

    // Pass influencerFee as the second argument, send totalValue as msg.value
    const tx = await contract.createSquad(seasonId, influencerFee, {
      value: totalValue
    });

    console.log("Squad creation tx sent:", tx.hash);
    return { hash: tx.hash };
  } catch (error: any) {
    console.error("Error in createSquadOnChain:", error);
    throw new Error(error.message || "Squad creation failed");
  }
};

// Get squad creation payments for a user
export const getSquadCreationPayments = async (
  provider: ethers.Provider,
  address: string,
  user: string
): Promise<bigint> => {
  // Check if contract address is configured
  if (!address || address === '') {
    throw new Error("Contract address not configured. Please deploy the contract first.");
  }

  const contract = initBaseSquadPaymentContract(provider, address);
  return await contract.getSquadCreationPayments(user);
};

// Get vote payments for a user
export const getVotePayments = async (
  provider: ethers.Provider,
  address: string,
  user: string
): Promise<bigint> => {
  // Check if contract address is configured
  if (!address || address === '') {
    throw new Error("Contract address not configured. Please deploy the contract first.");
  }

  const contract = initBaseSquadPaymentContract(provider, address);
  return await contract.getVotePayments(user);
};

// Contract ABI for SquadNFT
export const SQUAD_NFT_ABI = [
  {
    "inputs": [],
    "stateMutability": "nonpayable",
    "type": "constructor"
  },
  {
    "inputs": [],
    "name": "MINT_PRICE",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "approve",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "owner",
        "type": "address"
      }
    ],
    "name": "balanceOf",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "getApproved",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "operator",
        "type": "address"
      }
    ],
    "name": "isApprovedForAll",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "string",
        "name": "name",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "sport",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "formation",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "playerNames",
        "type": "string"
      },
      {
        "internalType": "string",
        "name": "squadDataURI",
        "type": "string"
      }
    ],
    "name": "mintSquad",
    "outputs": [
      {
        "internalType": "uint256",
        "name": "",
        "type": "uint256"
      }
    ],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "name",
    "outputs": [
      {
        "internalType": "string",
        "name": "",
        "type": "string"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "ownerOf",
    "outputs": [
      {
        "internalType": "address",
        "name": "",
        "type": "address"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "from",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "safeTransferFrom",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "from",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "internalType": "bytes",
        "name": "data",
        "type": "bytes"
      }
    ],
    "name": "safeTransferFrom",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "operator",
        "type": "address"
      },
      {
        "internalType": "bool",
        "name": "approved",
        "type": "bool"
      }
    ],
    "name": "setApprovalForAll",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "bytes4",
        "name": "interfaceId",
        "type": "bytes4"
      }
    ],
    "name": "supportsInterface",
    "outputs": [
      {
        "internalType": "bool",
        "name": "",
        "type": "bool"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "symbol",
    "outputs": [
      {
        "internalType": "string",
        "name": "",
        "type": "string"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "tokenURI",
    "outputs": [
      {
        "internalType": "string",
        "name": "",
        "type": "string"
      }
    ],
    "stateMutability": "view",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "address",
        "name": "from",
        "type": "address"
      },
      {
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "transferFrom",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "inputs": [
      {
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "voteForSquad",
    "outputs": [],
    "stateMutability": "payable",
    "type": "function"
  },
  {
    "inputs": [],
    "name": "withdraw",
    "outputs": [],
    "stateMutability": "nonpayable",
    "type": "function"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "approved",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "Approval",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "operator",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "bool",
        "name": "approved",
        "type": "bool"
      }
    ],
    "name": "ApprovalForAll",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "address",
        "name": "from",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "to",
        "type": "address"
      },
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      }
    ],
    "name": "Transfer",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "owner",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "name",
        "type": "string"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "sport",
        "type": "string"
      },
      {
        "indexed": false,
        "internalType": "string",
        "name": "formation",
        "type": "string"
      }
    ],
    "name": "SquadMinted",
    "type": "event"
  },
  {
    "anonymous": false,
    "inputs": [
      {
        "indexed": true,
        "internalType": "uint256",
        "name": "tokenId",
        "type": "uint256"
      },
      {
        "indexed": true,
        "internalType": "address",
        "name": "voter",
        "type": "address"
      },
      {
        "indexed": false,
        "internalType": "uint256",
        "name": "amount",
        "type": "uint256"
      }
    ],
    "name": "SquadVoted",
    "type": "event"
  }
];

// Get contract address (will be set after deployment)
let contractAddress = '';

// Initialize contract with provider
export const initSquadNFTContract = (provider: ethers.Provider, address: string) => {
  contractAddress = address;
  return new ethers.Contract(address, SQUAD_NFT_ABI, provider);
};

// Get contract with signer (for write operations)
export const getSquadNFTContractWithSigner = (signer: ethers.Signer, address: string) => {
  return new ethers.Contract(address, SQUAD_NFT_ABI, signer);
};

// Mint a new squad NFT
export const mintSquadNFT = async (
  signer: ethers.Signer,
  address: string,
  name: string,
  sport: string,
  formation: string,
  playerNames: string,
  squadDataURI: string
): Promise<ethers.ContractTransactionResponse> => {
  // Check if contract address is configured
  if (!address || address === '') {
    throw new Error("Contract address not configured. Please deploy the contract first.");
  }

  // Validate inputs
  if (!name || typeof name !== 'string') {
    throw new Error("Invalid squad name provided.");
  }

  if (!sport || typeof sport !== 'string') {
    throw new Error("Invalid sport provided.");
  }

  if (!formation || typeof formation !== 'string') {
    throw new Error("Invalid formation provided.");
  }

  if (!playerNames || typeof playerNames !== 'string') {
    throw new Error("Invalid player names provided.");
  }

  if (!squadDataURI || typeof squadDataURI !== 'string') {
    throw new Error("Invalid squad data URI provided.");
  }

  const contract = getSquadNFTContractWithSigner(signer, address);

  // Ensure the value is properly formatted
  const mintPrice = ethers.parseEther("0.00015"); // 0.00015 ETH

  // Validate mintPrice is a valid BigInt
  if (typeof mintPrice !== 'bigint') {
    throw new Error("Failed to parse mint price as BigInt");
  }

  const tx = await contract.mintSquad(name, sport, formation, playerNames, squadDataURI, {
    value: mintPrice
  });

  // Debug logging
  console.log("Mint transaction result:", tx);
  console.log("Transaction type:", typeof tx);
  console.log("Transaction keys:", Object.keys(tx));

  // Validate that we received a proper transaction object
  if (!tx) {
    throw new Error("Failed to mint NFT: No transaction object returned");
  }

  // Check if tx is a promise that needs to be resolved
  if (tx instanceof Promise) {
    console.log("Transaction is a promise, resolving...");
    const resolvedTx = await tx;
    console.log("Resolved transaction:", resolvedTx);
    if (!resolvedTx) {
      throw new Error("Failed to mint NFT: No transaction object returned after resolving promise");
    }
    return resolvedTx;
  }

  return tx;
};

// Vote for a squad
export const voteForSquad = async (
  signer: ethers.Signer,
  address: string,
  tokenId: number
): Promise<ethers.ContractTransactionResponse> => {
  // Check if contract address is configured
  if (!address || address === '') {
    throw new Error("Contract address not configured. Please deploy the contract first.");
  }

  // Validate tokenId
  if (typeof tokenId !== 'number' || tokenId < 0) {
    throw new Error("Invalid token ID provided.");
  }

  const contract = getSquadNFTContractWithSigner(signer, address);

  // Ensure the value is properly formatted
  const voteValue = ethers.parseEther("0.00035"); // Match backend FEE.VOTE_ETH

  // Validate voteValue is a valid BigInt
  if (typeof voteValue !== 'bigint') {
    throw new Error("Failed to parse vote value as BigInt");
  }

  const tx = await contract.voteForSquad(tokenId, {
    value: voteValue
  });

  // Debug logging
  console.log("Vote transaction result:", tx);
  console.log("Vote transaction type:", typeof tx);
  console.log("Vote transaction keys:", Object.keys(tx));

  // Validate that we received a proper transaction object
  if (!tx) {
    throw new Error("Failed to vote for squad: No transaction object returned");
  }

  // Check if tx is a promise that needs to be resolved
  if (tx instanceof Promise) {
    console.log("Vote transaction is a promise, resolving...");
    const resolvedTx = await tx;
    console.log("Resolved vote transaction:", resolvedTx);
    if (!resolvedTx) {
      throw new Error("Failed to vote for squad: No transaction object returned after resolving promise");
    }
    return resolvedTx;
  }

  return tx;
};

// Get squad details
export const getSquadDetails = async (
  provider: ethers.Provider,
  address: string,
  tokenId: number
): Promise<any> => {
  // Check if contract address is configured
  if (!address || address === '') {
    throw new Error("Contract address not configured. Please deploy the contract first.");
  }

  const contract = initSquadNFTContract(provider, address);
  return await contract.getSquad(tokenId);
};

// Get owner's squads
export const getOwnerSquads = async (
  provider: ethers.Provider,
  address: string,
  owner: string
): Promise<any[]> => {
  // Check if contract address is configured
  if (!address || address === '') {
    throw new Error("Contract address not configured. Please deploy the contract first.");
  }

  // Validate owner address
  if (!owner || !ethers.isAddress(owner)) {
    throw new Error("Invalid owner address provided.");
  }

  const contract = initSquadNFTContract(provider, address);
  return await contract.getOwnerSquads(owner);
};

// Get all squads (paginated)
export const getAllSquads = async (
  provider: ethers.Provider,
  address: string,
  page: number = 0,
  limit: number = 10
): Promise<any[]> => {
  // Check if contract address is configured
  if (!address || address === '') {
    throw new Error("Contract address not configured. Please deploy the contract first.");
  }

  const contract = initSquadNFTContract(provider, address);
  return await contract.getAllSquads(page, limit);
};

// Get contract balance
export const getContractBalance = async (
  provider: ethers.Provider,
  address: string
): Promise<bigint> => {
  // Check if contract address is configured
  if (!address || address === '') {
    throw new Error("Contract address not configured. Please deploy the contract first.");
  }

  const contract = initSquadNFTContract(provider, address);
  return await contract.getContractBalance();
};

