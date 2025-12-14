import { ethers } from 'ethers';
import { getEnvVar } from '../lib/env';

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
    // Validate signer
    console.log("Signer:", signer);
    if (!signer) {
      throw new Error("Invalid signer provided");
    }
    
    // Ensure the value is properly formatted
    const creationFee = ethers.parseEther("0.00015"); // 0.00015 ETH
    
    // Log the transaction details for debugging
    console.log("Preparing ETH transfer:", {
      to: address,
      value: ethers.formatEther(creationFee),
      valueWei: creationFee.toString()
    });
    
    // Use the provided wallet address as the recipient
    const recipientAddress = "0x23F16811d44c1fc9867D6B3752930BEff308c19F";
    
    // Prepare transaction
    const txRequest = {
      to: recipientAddress,
      value: creationFee,
      data: "0x00" // Minimal data to ensure it's treated as a simple transfer
    };
    
    // Add a fixed gas limit for simple ETH transfers (42000 gas)
    txRequest['gasLimit'] = 42000;
    
    // Send transaction
    console.log("Sending transaction:", txRequest);
    const txResult = await signer.sendTransaction(txRequest);
    
    console.log("Raw transaction result:", txResult);
    console.log("Transaction result type:", typeof txResult);
    console.log("Transaction result keys:", Object.keys(txResult));
    
    // Handle different return types from signer.sendTransaction
    let txHash: string;
    
    if (typeof txResult === 'string') {
      // If it's a string, it's already the transaction hash
      txHash = txResult;
      console.log("Transaction hash (string):", txHash);
    } else if (txResult && typeof txResult === 'object') {
      // If it's an object, try to get the hash property
      txHash = txResult.hash;
      console.log("Transaction object:", {
        hash: txResult.hash,
        from: txResult.from,
        to: txResult.to,
        value: txResult.value?.toString(),
        gasLimit: txResult.gasLimit?.toString(),
        data: txResult.data
      });
    } else {
      console.error("Unexpected transaction result type:", typeof txResult);
      throw new Error("Transaction failed: Unexpected return type from sendTransaction");
    }
    
    // Validate that we have a transaction hash
    if (!txHash || typeof txHash !== 'string' || txHash.length === 0) {
      console.error("Invalid transaction hash:", txHash);
      throw new Error("Transaction failed: No valid transaction hash returned");
    }
    
    // Return transaction hash immediately
    // In wagmi context, we don't need to wait for confirmation here
    // The waiting will be handled by the calling component
    return { hash: txHash };
  } catch (error: any) {
    console.error("Error in paySquadCreationFee:", error);
    
    // Provide more detailed error information
    if (error.reason) {
      throw new Error(`ETH transfer failed: ${error.reason}`);
    } else if (error.message) {
      throw new Error(`ETH transfer failed: ${error.message}`);
    } else if (error.code) {
      throw new Error(`ETH transfer failed with code ${error.code}: ${error.error?.message || 'Unknown error'}`);
    } else {
      throw new Error("ETH transfer failed for unknown reason");
    }
  }
};

// Pay fee to vote for a squad using direct ETH transfer
export const payVotingFee = async (
  signer: ethers.Signer,
  address: string
): Promise<{ hash: string }> => {
  try {
    // Validate signer
    console.log("Signer for voting:", signer);
    if (!signer) {
      throw new Error("Invalid signer provided for voting");
    }
    
    // Ensure the value is properly formatted
    const voteFee = ethers.parseEther("0.05"); // 0.05 ETH per vote
    
    // Log the transaction details for debugging
    console.log("Preparing vote ETH transfer:", {
      to: address,
      value: ethers.formatEther(voteFee),
      valueWei: voteFee.toString()
    });
    
    // Use the provided wallet address as the recipient
    const recipientAddress = "0x23F16811d44c1fc9867D6B3752930BEff308c19F";
    
    // Prepare transaction
    const txRequest = {
      to: recipientAddress,
      value: voteFee,
      data: "0x00" // Minimal data to ensure it's treated as a simple transfer
    };
    
    // Add a fixed gas limit for simple ETH transfers (42000 gas)
    txRequest['gasLimit'] = 42000;
    
    // Send transaction
    console.log("Sending vote transaction:", txRequest);
    const txResult = await signer.sendTransaction(txRequest);
    
    console.log("Raw vote transaction result:", txResult);
    console.log("Vote transaction result type:", typeof txResult);
    console.log("Vote transaction result keys:", Object.keys(txResult));
    
    // Handle different return types from signer.sendTransaction
    let txHash: string;
    
    if (typeof txResult === 'string') {
      // If it's a string, it's already the transaction hash
      txHash = txResult;
      console.log("Vote transaction hash (string):", txHash);
    } else if (txResult && typeof txResult === 'object') {
      // If it's an object, try to get the hash property
      txHash = txResult.hash;
      console.log("Vote transaction object:", {
        hash: txResult.hash,
        from: txResult.from,
        to: txResult.to,
        value: txResult.value?.toString(),
        gasLimit: txResult.gasLimit?.toString(),
        data: txResult.data
      });
    } else {
      console.error("Unexpected vote transaction result type:", typeof txResult);
      throw new Error("Vote transaction failed: Unexpected return type from sendTransaction");
    }
    
    // Validate that we have a transaction hash
    if (!txHash || typeof txHash !== 'string' || txHash.length === 0) {
      console.error("Invalid vote transaction hash:", txHash);
      throw new Error("Vote transaction failed: No valid transaction hash returned");
    }
    
    // Return transaction hash immediately
    // In wagmi context, we don't need to wait for confirmation here
    // The waiting will be handled by the calling component
    return { hash: txHash };
  } catch (error: any) {
    console.error("Error in payVotingFee:", error);
    
    // Provide more detailed error information
    if (error.reason) {
      throw new Error(`Vote ETH transfer failed: ${error.reason}`);
    } else if (error.message) {
      throw new Error(`Vote ETH transfer failed: ${error.message}`);
    } else if (error.code) {
      throw new Error(`Vote ETH transfer failed with code ${error.code}: ${error.error?.message || 'Unknown error'}`);
    } else {
      throw new Error("Vote ETH transfer failed for unknown reason");
    }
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
  const voteValue = ethers.parseEther("0.05"); // 0.05 ETH per vote
  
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