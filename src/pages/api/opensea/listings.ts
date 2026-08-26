import type { NextApiRequest, NextApiResponse } from 'next';

export interface OpenSeaCollection {
  rank: number;
  slug: string;
  name: string;
  chain: string;
  chainId: number;
  contract: string;
  avatar: string;
  banner?: string;
  verified: boolean;
  floorPrice: string;
  floorPriceRaw: number;
  floorPriceUsd: string;
  change1d: string;
  change1dIsPositive: boolean;
  topOffer: string;
  topOfferUsd: string;
  volume1d: string;
  sales1d: number;
  owners: string;
  totalSupply: string;
  description?: string;
}

export interface OpenSeaNFTListing {
  id: string;
  name: string;
  collection: string;
  collectionSlug: string;
  chain: string;
  chainId: number;
  contract: string;
  tokenId: string;
  image: string;
  price: string;
  priceRaw: number;
  currency: string;
  priceUsd: string;
  seller: string;
  rarity: string;
  floorPrice: string;
  openSeaUrl: string;
  verified: boolean;
  traits?: { trait_type: string; value: string }[];
}

export const OPENSEA_COLLECTIONS: OpenSeaCollection[] = [
  {
    rank: 1,
    slug: 'pudgypenguins',
    name: 'Pudgy Penguins',
    chain: 'Ethereum',
    chainId: 1,
    contract: '0xbd3531da5cf5857e7cfaa92426877b022e612cf8',
    avatar: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?w=200&auto=format&fit=crop&q=80',
    verified: true,
    floorPrice: '9.45 ETH',
    floorPriceRaw: 9.45,
    floorPriceUsd: '$25,326.00',
    change1d: '+7.5%',
    change1dIsPositive: true,
    topOffer: '8.85 ETH',
    topOfferUsd: '$23,718.00',
    volume1d: '$549.7K',
    sales1d: 51,
    owners: '5,105',
    totalSupply: '8,888',
    description: 'Pudgy Penguins is a collection of 8,888 cute NFT penguins thriving on the Ethereum blockchain.'
  },
  {
    rank: 2,
    slug: 'based-fellas',
    name: 'Based Fellas',
    chain: 'Base',
    chainId: 8453,
    contract: '0x294318ab4458f3fa55b8ef9810b427b3e198b1fe',
    avatar: 'https://images.unsplash.com/photo-1634973357973-f2ed2657db3c?w=200&auto=format&fit=crop&q=80',
    verified: true,
    floorPrice: '0.045 ETH',
    floorPriceRaw: 0.045,
    floorPriceUsd: '$120.60',
    change1d: '+14.2%',
    change1dIsPositive: true,
    topOffer: '0.040 ETH',
    topOfferUsd: '$107.20',
    volume1d: '$82.4K',
    sales1d: 248,
    owners: '3,420',
    totalSupply: '10,000',
    description: 'The iconic 10,000 Based Fellas championing onchain culture on Base.'
  },
  {
    rank: 3,
    slug: 'base-gods',
    name: 'Base Gods',
    chain: 'Base',
    chainId: 8453,
    contract: '0x301e74f8087265bc6dd860517865239a515ad471',
    avatar: 'https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=200&auto=format&fit=crop&q=80',
    verified: true,
    floorPrice: '0.082 ETH',
    floorPriceRaw: 0.082,
    floorPriceUsd: '$219.80',
    change1d: '+8.9%',
    change1dIsPositive: true,
    topOffer: '0.075 ETH',
    topOfferUsd: '$201.00',
    volume1d: '$114.5K',
    sales1d: 116,
    owners: '2,890',
    totalSupply: '5,000',
    description: 'Divine avatars crafted for the leaders of the onchain revolution.'
  },
  {
    rank: 4,
    slug: 'boredapeyachtclub',
    name: 'Bored Ape Yacht Club',
    chain: 'Ethereum',
    chainId: 1,
    contract: '0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d',
    avatar: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=200&auto=format&fit=crop&q=80',
    verified: true,
    floorPrice: '14.20 ETH',
    floorPriceRaw: 14.2,
    floorPriceUsd: '$38,056.00',
    change1d: '+4.3%',
    change1dIsPositive: true,
    topOffer: '13.80 ETH',
    topOfferUsd: '$36,984.00',
    volume1d: '$680.2K',
    sales1d: 38,
    owners: '5,890',
    totalSupply: '10,000',
    description: 'A limited NFT collection where the token doubles as your membership to a swamp club for apes.'
  },
  {
    rank: 5,
    slug: 'mfers',
    name: 'mfers',
    chain: 'Ethereum',
    chainId: 1,
    contract: '0x79fcdef22feed20eddacbb2587640e45491b757f',
    avatar: 'https://images.unsplash.com/photo-1563089145-599997674d42?w=200&auto=format&fit=crop&q=80',
    verified: true,
    floorPrice: '0.42 ETH',
    floorPriceRaw: 0.42,
    floorPriceUsd: '$1,125.60',
    change1d: '+6.4%',
    change1dIsPositive: true,
    topOffer: '0.39 ETH',
    topOfferUsd: '$1,045.20',
    volume1d: '$98.6K',
    sales1d: 63,
    owners: '5,500',
    totalSupply: '10,021',
    description: 'Generated stick figures living their best life in web3, created by sartoshi.'
  },
  {
    rank: 6,
    slug: 'madlads',
    name: 'Mad Lads',
    chain: 'Solana',
    chainId: 101,
    contract: 'J1S9H3Q52KaR3LsM45qSp7rU',
    avatar: 'https://images.unsplash.com/photo-1637858868799-7f26a0640eb6?w=200&auto=format&fit=crop&q=80',
    verified: true,
    floorPrice: '64.50 SOL',
    floorPriceRaw: 64.5,
    floorPriceUsd: '$9,675.00',
    change1d: '+11.1%',
    change1dIsPositive: true,
    topOffer: '62.00 SOL',
    topOfferUsd: '$9,300.00',
    volume1d: '$412.5K',
    sales1d: 72,
    owners: '5,200',
    totalSupply: '10,000',
    description: 'Mad Lads is an xNFT collection by Coral, powering next-gen Solana culture.'
  },
  {
    rank: 7,
    slug: 'tiny-based-frogs',
    name: 'Tiny Based Frogs',
    chain: 'Base',
    chainId: 8453,
    contract: '0x228f4201b17b6291a18c353907c0ca5ad200d7fb',
    avatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80',
    verified: true,
    floorPrice: '0.028 ETH',
    floorPriceRaw: 0.028,
    floorPriceUsd: '$75.04',
    change1d: '+21.4%',
    change1dIsPositive: true,
    topOffer: '0.024 ETH',
    topOfferUsd: '$64.32',
    volume1d: '$45.2K',
    sales1d: 194,
    owners: '1,940',
    totalSupply: '999',
    description: '100% vector onchain frogs hopping across the Base network.'
  },
  {
    rank: 8,
    slug: 'cyberkongz-vx',
    name: 'CyberKongz VX',
    chain: 'Polygon',
    chainId: 137,
    contract: '0x7ea3c0133c9c366141aa5098ffb4e7e7a329d2b8',
    avatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&auto=format&fit=crop&q=80',
    verified: true,
    floorPrice: '180 POL',
    floorPriceRaw: 180,
    floorPriceUsd: '$81.00',
    change1d: '+5.8%',
    change1dIsPositive: true,
    topOffer: '165 POL',
    topOfferUsd: '$74.25',
    volume1d: '$32.8K',
    sales1d: 84,
    owners: '4,615',
    totalSupply: '15,000',
    description: '3D Voxel CyberKongz VX built for gaming in the metaverse.'
  },
  {
    rank: 9,
    slug: 'azuki',
    name: 'Azuki',
    chain: 'Ethereum',
    chainId: 1,
    contract: '0xed5af388653567af2f388e6224dc7c3141414a3b',
    avatar: 'https://images.unsplash.com/photo-1569705460033-cfaa4bf9f822?w=200&auto=format&fit=crop&q=80',
    verified: true,
    floorPrice: '4.80 ETH',
    floorPriceRaw: 4.80,
    floorPriceUsd: '$12,864.00',
    change1d: '+8.5%',
    change1dIsPositive: true,
    topOffer: '4.60 ETH',
    topOfferUsd: '$12,328.00',
    volume1d: '$389.0K',
    sales1d: 34,
    owners: '5,140',
    totalSupply: '10,000',
    description: 'A brand for the metaverse built by the community.'
  },
  {
    rank: 10,
    slug: 'doodles-official',
    name: 'Doodles',
    chain: 'Ethereum',
    chainId: 1,
    contract: '0x8a90cab2b38dba80c64b7734e58ee1db38b8992e',
    avatar: 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=200&auto=format&fit=crop&q=80',
    verified: true,
    floorPrice: '1.45 ETH',
    floorPriceRaw: 1.45,
    floorPriceUsd: '$3,886.00',
    change1d: '+3.2%',
    change1dIsPositive: true,
    topOffer: '1.38 ETH',
    topOfferUsd: '$3,698.40',
    volume1d: '$142.1K',
    sales1d: 29,
    owners: '4,920',
    totalSupply: '10,000',
    description: 'A community-driven collectibles project featuring art by Burnt Toast.'
  },
  {
    rank: 11,
    slug: 'onchain-gaias',
    name: 'Onchain Gaias',
    chain: 'Base',
    chainId: 8453,
    contract: '0x81b7e08f65bdf5648606c89998a9cc8164397647',
    avatar: 'https://images.unsplash.com/photo-1637858868799-7f26a0640eb6?w=200&auto=format&fit=crop&q=80',
    verified: true,
    floorPrice: '0.15 ETH',
    floorPriceRaw: 0.15,
    floorPriceUsd: '$402.00',
    change1d: '+16.2%',
    change1dIsPositive: true,
    topOffer: '0.13 ETH',
    topOfferUsd: '$348.40',
    volume1d: '$68.7K',
    sales1d: 161,
    owners: '880',
    totalSupply: '2,700',
    description: 'Elemental celestial beings living onchain on Base.'
  },
  {
    rank: 12,
    slug: 'zorbs',
    name: 'Zorbs',
    chain: 'Zora',
    chainId: 7777777,
    contract: '0xca21d4228cdcc68d4e23807e5e370c07577dd152',
    avatar: 'https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=200&auto=format&fit=crop&q=80',
    verified: true,
    floorPrice: '0.015 ETH',
    floorPriceRaw: 0.015,
    floorPriceUsd: '$40.20',
    change1d: '+1.8%',
    change1dIsPositive: true,
    topOffer: '0.012 ETH',
    topOfferUsd: '$32.16',
    volume1d: '$18.8K',
    sales1d: 52,
    owners: '3,200',
    totalSupply: '8,000',
    description: 'Dynamic gradient spheres celebrating the expansion of the Zora network.'
  }
];

export const CURATED_MULTICHAIN_NFTS: OpenSeaNFTListing[] = [
  // 1. Base Chain
  {
    id: 'base-fellas-2184',
    name: 'Based Fellas #2184',
    collection: 'Based Fellas',
    collectionSlug: 'based-fellas',
    chain: 'Base',
    chainId: 8453,
    contract: '0x294318ab4458f3fa55b8ef9810b427b3e198b1fe',
    tokenId: '2184',
    image: 'https://images.unsplash.com/photo-1634973357973-f2ed2657db3c?w=500&auto=format&fit=crop&q=80',
    price: '0.045 ETH',
    priceRaw: 0.045,
    currency: 'ETH',
    priceUsd: '$120.60',
    seller: '0x3C80...7A25',
    rarity: 'Legendary',
    floorPrice: '0.038 ETH',
    openSeaUrl: 'https://opensea.io/assets/base/0x294318ab4458f3fa55b8ef9810b427b3e198b1fe/2184',
    verified: true,
    traits: [{ trait_type: 'Species', value: 'Blue Fella' }, { trait_type: 'Hat', value: 'Base Cap' }]
  },
  {
    id: 'base-gods-842',
    name: 'Base Gods #842',
    collection: 'Base Gods',
    collectionSlug: 'base-gods',
    chain: 'Base',
    chainId: 8453,
    contract: '0x301e74f8087265bc6dd860517865239a515ad471',
    tokenId: '842',
    image: 'https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=500&auto=format&fit=crop&q=80',
    price: '0.082 ETH',
    priceRaw: 0.082,
    currency: 'ETH',
    priceUsd: '$219.80',
    seller: '0x71CA...419C',
    rarity: 'Epic',
    floorPrice: '0.075 ETH',
    openSeaUrl: 'https://opensea.io/assets/base/0x301e74f8087265bc6dd860517865239a515ad471/842',
    verified: true,
    traits: [{ trait_type: 'Form', value: 'Zeus Gold' }, { trait_type: 'Aura', value: 'Lightning' }]
  },
  {
    id: 'tiny-based-frogs-104',
    name: 'Tiny Based Frog #104',
    collection: 'Tiny Based Frogs',
    collectionSlug: 'tiny-based-frogs',
    chain: 'Base',
    chainId: 8453,
    contract: '0x228f4201b17b6291a18c353907c0ca5ad200d7fb',
    tokenId: '104',
    image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500&auto=format&fit=crop&q=80',
    price: '0.028 ETH',
    priceRaw: 0.028,
    currency: 'ETH',
    priceUsd: '$75.04',
    seller: '0x9918...10AE',
    rarity: 'Rare',
    floorPrice: '0.025 ETH',
    openSeaUrl: 'https://opensea.io/assets/base/0x228f4201b17b6291a18c353907c0ca5ad200d7fb/104',
    verified: true,
    traits: [{ trait_type: 'Skin', value: 'Emerald Green' }, { trait_type: 'Eyes', value: 'Laser' }]
  },
  {
    id: 'onchain-gaias-412',
    name: 'Onchain Gaia #412',
    collection: 'Onchain Gaias',
    collectionSlug: 'onchain-gaias',
    chain: 'Base',
    chainId: 8453,
    contract: '0x81b7e08f65bdf5648606c89998a9cc8164397647',
    tokenId: '412',
    image: 'https://images.unsplash.com/photo-1637858868799-7f26a0640eb6?w=500&auto=format&fit=crop&q=80',
    price: '0.15 ETH',
    priceRaw: 0.15,
    currency: 'ETH',
    priceUsd: '$402.00',
    seller: '0x18B2...45CF',
    rarity: 'Legendary',
    floorPrice: '0.12 ETH',
    openSeaUrl: 'https://opensea.io/assets/base/0x81b7e08f65bdf5648606c89998a9cc8164397647/412',
    verified: true,
    traits: [{ trait_type: 'Element', value: 'Solar Celestial' }]
  },

  // 2. Ethereum Mainnet
  {
    id: 'pudgy-penguin-6481',
    name: 'Pudgy Penguin #6481',
    collection: 'Pudgy Penguins',
    collectionSlug: 'pudgypenguins',
    chain: 'Ethereum',
    chainId: 1,
    contract: '0xbd3531da5cf5857e7cfaa92426877b022e612cf8',
    tokenId: '6481',
    image: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?w=500&auto=format&fit=crop&q=80',
    price: '9.45 ETH',
    priceRaw: 9.45,
    currency: 'ETH',
    priceUsd: '$25,326.00',
    seller: '0x44B0...9102',
    rarity: 'Legendary',
    floorPrice: '9.20 ETH',
    openSeaUrl: 'https://opensea.io/assets/ethereum/0xbd3531da5cf5857e7cfaa92426877b022e612cf8/6481',
    verified: true,
    traits: [{ trait_type: 'Head', value: 'Flat Cap' }, { trait_type: 'Outfit', value: 'Turtleneck Green' }]
  },
  {
    id: 'pudgy-penguin-2940',
    name: 'Pudgy Penguin #2940',
    collection: 'Pudgy Penguins',
    collectionSlug: 'pudgypenguins',
    chain: 'Ethereum',
    chainId: 1,
    contract: '0xbd3531da5cf5857e7cfaa92426877b022e612cf8',
    tokenId: '2940',
    image: 'https://images.unsplash.com/photo-1544717305-2782549b5136?w=500&auto=format&fit=crop&q=80',
    price: '9.80 ETH',
    priceRaw: 9.80,
    currency: 'ETH',
    priceUsd: '$26,264.00',
    seller: '0x88F1...4409',
    rarity: 'Epic',
    floorPrice: '9.20 ETH',
    openSeaUrl: 'https://opensea.io/assets/ethereum/0xbd3531da5cf5857e7cfaa92426877b022e612cf8/2940',
    verified: true,
    traits: [{ trait_type: 'Head', value: 'Crown' }, { trait_type: 'Outfit', value: 'King Robe' }]
  },
  {
    id: 'mfer-10020',
    name: 'mfer #10020',
    collection: 'mfers',
    collectionSlug: 'mfers',
    chain: 'Ethereum',
    chainId: 1,
    contract: '0x79fcdef22feed20eddacbb2587640e45491b757f',
    tokenId: '10020',
    image: 'https://images.unsplash.com/photo-1563089145-599997674d42?w=500&auto=format&fit=crop&q=80',
    price: '0.42 ETH',
    priceRaw: 0.42,
    currency: 'ETH',
    priceUsd: '$1,125.60',
    seller: '0x88AE...33B1',
    rarity: 'Rare',
    floorPrice: '0.39 ETH',
    openSeaUrl: 'https://opensea.io/assets/ethereum/0x79fcdef22feed20eddacbb2587640e45491b757f/10020',
    verified: true,
    traits: [{ trait_type: 'Headphones', value: 'Blue' }, { trait_type: 'Smoke', value: 'Pipe' }]
  },
  {
    id: 'mfer-7241',
    name: 'mfer #7241',
    collection: 'mfers',
    collectionSlug: 'mfers',
    chain: 'Ethereum',
    chainId: 1,
    contract: '0x79fcdef22feed20eddacbb2587640e45491b757f',
    tokenId: '7241',
    image: 'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=500&auto=format&fit=crop&q=80',
    price: '0.45 ETH',
    priceRaw: 0.45,
    currency: 'ETH',
    priceUsd: '$1,206.00',
    seller: '0x992B...01FE',
    rarity: 'Rare',
    floorPrice: '0.39 ETH',
    openSeaUrl: 'https://opensea.io/assets/ethereum/0x79fcdef22feed20eddacbb2587640e45491b757f/7241',
    verified: true,
    traits: [{ trait_type: 'Hat', value: 'Top Hat' }, { trait_type: 'Eyes', value: 'Shades' }]
  },
  {
    id: 'cryptopunk-5822',
    name: 'CryptoPunk #5822',
    collection: 'CryptoPunks',
    collectionSlug: 'cryptopunks',
    chain: 'Ethereum',
    chainId: 1,
    contract: '0xb47e3cd837ddf8e4c57f05d70ab865de6e193bbb',
    tokenId: '5822',
    image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500&auto=format&fit=crop&q=80',
    price: '48.00 ETH',
    priceRaw: 48.0,
    currency: 'ETH',
    priceUsd: '$128,640.00',
    seller: '0x12FA...4490',
    rarity: 'Mythic',
    floorPrice: '38.50 ETH',
    openSeaUrl: 'https://opensea.io/assets/ethereum/0xb47e3cd837ddf8e4c57f05d70ab865de6e193bbb/5822',
    verified: true,
    traits: [{ trait_type: 'Type', value: 'Alien' }, { trait_type: 'Accessory', value: 'Bandana' }]
  },
  {
    id: 'bayc-9999',
    name: 'Bored Ape #9999',
    collection: 'Bored Ape Yacht Club',
    collectionSlug: 'boredapeyachtclub',
    chain: 'Ethereum',
    chainId: 1,
    contract: '0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d',
    tokenId: '9999',
    image: 'https://images.unsplash.com/photo-1578632767115-351597cf2477?w=500&auto=format&fit=crop&q=80',
    price: '14.20 ETH',
    priceRaw: 14.2,
    currency: 'ETH',
    priceUsd: '$38,056.00',
    seller: '0x629A...EE10',
    rarity: 'Legendary',
    floorPrice: '13.80 ETH',
    openSeaUrl: 'https://opensea.io/assets/ethereum/0xbc4ca0eda7647a8ab7c2061c2e118a18a936f13d/9999',
    verified: true,
    traits: [{ trait_type: 'Fur', value: 'Golden Brown' }, { trait_type: 'Hat', value: 'Captain Cap' }]
  },
  {
    id: 'doodle-8821',
    name: 'Doodle #8821',
    collection: 'Doodles',
    collectionSlug: 'doodles-official',
    chain: 'Ethereum',
    chainId: 1,
    contract: '0x8a90cab2b38dba80c64b7734e58ee1db38b8992e',
    tokenId: '8821',
    image: 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=500&auto=format&fit=crop&q=80',
    price: '1.45 ETH',
    priceRaw: 1.45,
    currency: 'ETH',
    priceUsd: '$3,886.00',
    seller: '0x19B8...28AE',
    rarity: 'Epic',
    floorPrice: '1.40 ETH',
    openSeaUrl: 'https://opensea.io/assets/ethereum/0x8a90cab2b38dba80c64b7734e58ee1db38b8992e/8821',
    verified: true,
    traits: [{ trait_type: 'Hair', value: 'Rainbow Cloud' }]
  },
  {
    id: 'azuki-4028',
    name: 'Azuki #4028',
    collection: 'Azuki',
    collectionSlug: 'azuki',
    chain: 'Ethereum',
    chainId: 1,
    contract: '0xed5af388653567af2f388e6224dc7c3141414a3b',
    tokenId: '4028',
    image: 'https://images.unsplash.com/photo-1569705460033-cfaa4bf9f822?w=500&auto=format&fit=crop&q=80',
    price: '4.80 ETH',
    priceRaw: 4.80,
    currency: 'ETH',
    priceUsd: '$12,864.00',
    seller: '0x301B...78A1',
    rarity: 'Legendary',
    floorPrice: '4.60 ETH',
    openSeaUrl: 'https://opensea.io/assets/ethereum/0xed5af388653567af2f388e6224dc7c3141414a3b/4028',
    verified: true,
    traits: [{ trait_type: 'Type', value: 'Red Spirit' }, { trait_type: 'Offhand', value: 'Katana' }]
  },

  // 3. Polygon
  {
    id: 'cyberkongz-polygon-492',
    name: 'CyberKongz VX #492',
    collection: 'CyberKongz VX',
    collectionSlug: 'cyberkongz-vx',
    chain: 'Polygon',
    chainId: 137,
    contract: '0x7ea3c0133c9c366141aa5098ffb4e7e7a329d2b8',
    tokenId: '492',
    image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500&auto=format&fit=crop&q=80',
    price: '180 POL',
    priceRaw: 180,
    currency: 'POL',
    priceUsd: '$81.00',
    seller: '0x55C1...189E',
    rarity: 'Epic',
    floorPrice: '150 POL',
    openSeaUrl: 'https://opensea.io/assets/matic/0x7ea3c0133c9c366141aa5098ffb4e7e7a329d2b8/492',
    verified: true,
    traits: [{ trait_type: 'Class', value: 'Cyber Gorilla' }]
  },

  // 4. Arbitrum
  {
    id: 'smol-brains-881',
    name: 'Smol Brain #881',
    collection: 'Smol Brains',
    collectionSlug: 'smol-brains',
    chain: 'Arbitrum',
    chainId: 42161,
    contract: '0x6325439389e0797ab35752b4f43a14c004f22a9c',
    tokenId: '881',
    image: 'https://images.unsplash.com/photo-1634973357973-f2ed2657db3c?w=500&auto=format&fit=crop&q=80',
    price: '0.12 ETH',
    priceRaw: 0.12,
    currency: 'ETH',
    priceUsd: '$321.60',
    seller: '0x66B9...7710',
    rarity: 'Rare',
    floorPrice: '0.10 ETH',
    openSeaUrl: 'https://opensea.io/assets/arbitrum/0x6325439389e0797ab35752b4f43a14c004f22a9c/881',
    verified: true,
    traits: [{ trait_type: 'IQ', value: '300' }]
  },

  // 5. Optimism
  {
    id: 'optipunk-120',
    name: 'OptiPunk #120',
    collection: 'OptiPunks',
    collectionSlug: 'optipunks',
    chain: 'Optimism',
    chainId: 10,
    contract: '0x8b394f447715f5ff771cf6ecae071cf9e262ba76',
    tokenId: '120',
    image: 'https://images.unsplash.com/photo-1563089145-599997674d42?w=500&auto=format&fit=crop&q=80',
    price: '0.035 ETH',
    priceRaw: 0.035,
    currency: 'ETH',
    priceUsd: '$93.80',
    seller: '0x1902...55AA',
    rarity: 'Rare',
    floorPrice: '0.030 ETH',
    openSeaUrl: 'https://opensea.io/assets/optimism/0x8b394f447715f5ff771cf6ecae071cf9e262ba76/120',
    verified: true,
    traits: [{ trait_type: 'Cap', value: 'Red Beanie' }]
  },

  // 6. Solana
  {
    id: 'mad-lads-140',
    name: 'Mad Lads #140',
    collection: 'Mad Lads',
    collectionSlug: 'madlads',
    chain: 'Solana',
    chainId: 101,
    contract: 'J1S9H3Q52KaR3LsM45qSp7rU',
    tokenId: '140',
    image: 'https://images.unsplash.com/photo-1637858868799-7f26a0640eb6?w=500&auto=format&fit=crop&q=80',
    price: '64.50 SOL',
    priceRaw: 64.5,
    currency: 'SOL',
    priceUsd: '$9,675.00',
    seller: '7XqP...991A',
    rarity: 'Mythic',
    floorPrice: '62.00 SOL',
    openSeaUrl: 'https://opensea.io/assets/solana/madlads/140',
    verified: true,
    traits: [{ trait_type: 'Suit', value: 'Armor' }]
  },

  // 7. Zora
  {
    id: 'zorb-44',
    name: 'Zorb #44',
    collection: 'Zorbs',
    collectionSlug: 'zorbs',
    chain: 'Zora',
    chainId: 7777777,
    contract: '0xca21d4228cdcc68d4e23807e5e370c07577dd152',
    tokenId: '44',
    image: 'https://images.unsplash.com/photo-1620641788421-7a1c342ea42e?w=500&auto=format&fit=crop&q=80',
    price: '0.015 ETH',
    priceRaw: 0.015,
    currency: 'ETH',
    priceUsd: '$40.20',
    seller: '0x7701...99BC',
    rarity: 'Epic',
    floorPrice: '0.012 ETH',
    openSeaUrl: 'https://opensea.io/assets/zora/0xca21d4228cdcc68d4e23807e5e370c07577dd152/44',
    verified: true,
    traits: [{ trait_type: 'Gradient', value: 'Cosmic Rainbow' }]
  }
];

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { chain, collection, search, tab } = req.query;

  try {
    let filteredCollections = [...OPENSEA_COLLECTIONS];
    let filteredListings = [...CURATED_MULTICHAIN_NFTS];

    // Filter by chain
    if (chain && typeof chain === 'string' && chain.toLowerCase() !== 'all' && chain.toLowerCase() !== 'all chains') {
      filteredCollections = filteredCollections.filter(c => c.chain.toLowerCase() === chain.toLowerCase());
      filteredListings = filteredListings.filter(item => item.chain.toLowerCase() === chain.toLowerCase());
    }

    // Filter by collection
    if (collection && typeof collection === 'string') {
      const colSlug = collection.toLowerCase();
      filteredCollections = filteredCollections.filter(c => 
        c.slug.toLowerCase().includes(colSlug) ||
        c.name.toLowerCase().includes(colSlug)
      );
      filteredListings = filteredListings.filter(item => 
        item.collectionSlug.toLowerCase().includes(colSlug) ||
        item.collection.toLowerCase().includes(colSlug)
      );
    }

    // Filter by search keyword
    if (search && typeof search === 'string' && search.trim().length > 0) {
      const q = search.toLowerCase().trim();
      filteredCollections = filteredCollections.filter(c =>
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        c.chain.toLowerCase().includes(q) ||
        c.contract.toLowerCase().includes(q)
      );
      filteredListings = filteredListings.filter(item =>
        item.name.toLowerCase().includes(q) ||
        item.collection.toLowerCase().includes(q) ||
        item.chain.toLowerCase().includes(q) ||
        item.contract.toLowerCase().includes(q)
      );
    }

    // Sort collections if tab is top or trending
    if (tab === 'top') {
      filteredCollections.sort((a, b) => b.floorPriceRaw - a.floorPriceRaw);
    } else {
      // Default: trending by sales/volume
      filteredCollections.sort((a, b) => b.sales1d - a.sales1d);
    }

    // Re-assign ranks
    filteredCollections = filteredCollections.map((c, idx) => ({ ...c, rank: idx + 1 }));

    return res.status(200).json({
      success: true,
      collections: filteredCollections,
      listings: filteredListings,
      count: filteredListings.length,
      chains: ['All Chains', 'Base', 'Ethereum', 'Polygon', 'Arbitrum', 'Optimism', 'Solana', 'Zora']
    });
  } catch (error: any) {
    console.error('Error fetching OpenSea data:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}
