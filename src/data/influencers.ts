export interface Influencer {
    id: string;
    handle: string;
    name: string;
    platform: 'twitter' | 'instagram' | 'youtube' | 'tiktok' | 'twitch' | 'kick';
    followers: number;
    price: number;
    boost: number; // Multiplier percentage (e.g. 5 = 5%)
    image: string;
    tier: 'Legendary' | 'Epic' | 'Rare' | 'Common';
    available: boolean;
}

export const INFLUENCERS: Influencer[] = [
    { id: '1', handle: "elonmusk", name: "Elon Musk", platform: "twitter", followers: 150000000, price: 0.50, boost: 20, image: "https://unavatar.io/twitter/elonmusk", tier: "Legendary", available: true },
    { id: '2', handle: "mrbeast", name: "MrBeast", platform: "youtube", followers: 180000000, price: 0.50, boost: 20, image: "https://unavatar.io/twitter/mrbeast", tier: "Legendary", available: true },
    { id: '3', handle: "ksi", name: "KSI", platform: "youtube", followers: 24000000, price: 0.40, boost: 15, image: "https://unavatar.io/twitter/ksi", tier: "Epic", available: true },
    { id: '4', handle: "ishowspeed", name: "IShowSpeed", platform: "youtube", followers: 20000000, price: 0.40, boost: 15, image: "https://unavatar.io/twitter/ishowspeed", tier: "Epic", available: true },
    { id: '5', handle: "xqc", name: "xQc", platform: "twitch", followers: 12000000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/xqc", tier: "Rare", available: true },
    { id: '6', handle: "kaicenat", name: "Kai Cenat", platform: "twitch", followers: 6000000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/kaicenat", tier: "Rare", available: true },
    { id: '7', handle: "loganpaul", name: "Logan Paul", platform: "youtube", followers: 23000000, price: 0.40, boost: 15, image: "https://unavatar.io/twitter/loganpaul", tier: "Epic", available: true },
    { id: '8', handle: "adinross", name: "Adin Ross", platform: "kick", followers: 7000000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/adinross", tier: "Rare", available: true },
    { id: '9', handle: "pokimane", name: "Pokimane", platform: "twitch", followers: 9000000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/pokimane", tier: "Rare", available: true },
    { id: '10', handle: "ninjas", name: "Ninja", platform: "twitch", followers: 18000000, price: 0.30, boost: 10, image: "https://unavatar.io/twitter/ninja", tier: "Epic", available: true },
    { id: '11', handle: "khabylame", name: "Khaby Lame", platform: "tiktok", followers: 160000000, price: 0.50, boost: 20, image: "https://unavatar.io/twitter/khabylame", tier: "Legendary", available: true },
    { id: '12', handle: "addisonre", name: "Addison Rae", platform: "tiktok", followers: 88000000, price: 0.50, boost: 20, image: "https://unavatar.io/twitter/addisonre", tier: "Legendary", available: true },
    { id: '13', handle: "bellapoarch", name: "Bella Poarch", platform: "tiktok", followers: 92000000, price: 0.50, boost: 20, image: "https://unavatar.io/twitter/bellapoarch", tier: "Legendary", available: true },
    { id: '14', handle: "zachking", name: "Zach King", platform: "tiktok", followers: 75000000, price: 0.50, boost: 20, image: "https://unavatar.io/twitter/zachking", tier: "Legendary", available: true },
    { id: '15', handle: "juventus", name: "Juventus", platform: "twitter", followers: 10000000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/juventus", tier: "Rare", available: true },
    { id: '16', handle: "manutd", name: "Man Utd", platform: "twitter", followers: 35000000, price: 0.50, boost: 20, image: "https://unavatar.io/twitter/manutd", tier: "Legendary", available: true },
    { id: '17', handle: "realmadrid", name: "Real Madrid", platform: "twitter", followers: 45000000, price: 0.50, boost: 20, image: "https://unavatar.io/twitter/realmadrid", tier: "Legendary", available: true },
    { id: '18', handle: "fcbarcelona", name: "FC Barcelona", platform: "twitter", followers: 46000000, price: 0.50, boost: 20, image: "https://unavatar.io/twitter/fcbarcelona", tier: "Legendary", available: true },
    { id: '19', handle: "liverpoolfc", name: "Liverpool FC", platform: "twitter", followers: 22000000, price: 0.40, boost: 15, image: "https://unavatar.io/twitter/liverpoolfc", tier: "Epic", available: true },
    { id: '20', handle: "chelseafc", name: "Chelsea FC", platform: "twitter", followers: 20000000, price: 0.40, boost: 15, image: "https://unavatar.io/twitter/chelseafc", tier: "Epic", available: true },
    { id: '21', handle: "mancity", name: "Man City", platform: "twitter", followers: 15000000, price: 0.30, boost: 10, image: "https://unavatar.io/twitter/mancity", tier: "Epic", available: true },
    { id: '22', handle: "arsenal", name: "Arsenal", platform: "twitter", followers: 20000000, price: 0.40, boost: 15, image: "https://unavatar.io/twitter/arsenal", tier: "Epic", available: true },
    { id: '23', handle: "fabrizioromano", name: "Fabrizio Romano", platform: "twitter", followers: 18000000, price: 0.30, boost: 10, image: "https://unavatar.io/twitter/fabrizioromano", tier: "Epic", available: true },
    { id: '24', handle: "markgoldbridge", name: "Mark Goldbridge", platform: "youtube", followers: 800000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/markgoldbridge", tier: "Common", available: true },
    { id: '25', handle: "chunkz", name: "Chunkz", platform: "youtube", followers: 3000000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/chunkz", tier: "Rare", available: true },
    { id: '26', handle: "filly", name: "Yung Filly", platform: "youtube", followers: 2500000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/yungfilly", tier: "Rare", available: true },
    { id: '27', handle: "harrypinero", name: "Harry Pinero", platform: "youtube", followers: 1200000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/harrypinero", tier: "Rare", available: true },
    { id: '28', handle: "darkestman", name: "Darkest Man", platform: "youtube", followers: 500000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/darkestman", tier: "Common", available: true },
    { id: '29', handle: "sharky", name: "Sharky", platform: "youtube", followers: 900000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/sharky", tier: "Common", available: true },
    { id: '30', handle: "niko", name: "Niko Omilana", platform: "youtube", followers: 4500000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/nikoomilana", tier: "Rare", available: true },
    { id: '31', handle: "ajshabeel", name: "AJ Shabeel", platform: "youtube", followers: 800000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/ajshabeel", tier: "Common", available: true },
    { id: '32', handle: "kingkenny", name: "King Kenny", platform: "youtube", followers: 2100000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/kingkenny", tier: "Rare", available: true },
    { id: '33', handle: "gib", name: "AnEsonGib", platform: "youtube", followers: 2300000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/anesongib", tier: "Rare", available: true },
    { id: '34', handle: "calfreezy", name: "Calfreezy", platform: "youtube", followers: 4000000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/calfreezy", tier: "Rare", available: true },
    { id: '35', handle: "callux", name: "Callux", platform: "youtube", followers: 3800000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/callux", tier: "Rare", available: true },
    { id: '36', handle: "chrismd", name: "ChrisMD", platform: "youtube", followers: 5800000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/chrismd", tier: "Rare", available: true },
    { id: '37', handle: "w2s", name: "W2S", platform: "youtube", followers: 16000000, price: 0.30, boost: 10, image: "https://unavatar.io/twitter/w2s", tier: "Epic", available: true },
    { id: '38', handle: "miniminter", name: "Miniminter", platform: "youtube", followers: 10000000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/miniminter", tier: "Rare", available: true },
    { id: '39', handle: "zerkaa", name: "Zerkaa", platform: "youtube", followers: 4500000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/zerkaa", tier: "Rare", available: true },
    { id: '40', handle: "tbjzl", name: "TBJZL", platform: "youtube", followers: 4800000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/tbjzl", tier: "Rare", available: true },
    { id: '41', handle: "vikkstar123", name: "Vikkstar123", platform: "youtube", followers: 7700000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/vikkstar123", tier: "Rare", available: true },
    { id: '42', handle: "behzinga", name: "Behzinga", platform: "youtube", followers: 4900000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/behzinga", tier: "Rare", available: true },
    { id: '43', handle: "joshzerker", name: "Josh Zerker", platform: "twitter", followers: 2500000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/joshzerker", tier: "Rare", available: true },
    { id: '44', handle: "tobi", name: "Tobi Brown", platform: "twitter", followers: 2800000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/tobjizzle", tier: "Rare", available: true },
    { id: '45', handle: "ethanpayne", name: "Ethan Payne", platform: "twitter", followers: 2900000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/behzinga", tier: "Rare", available: true },
    { id: '46', handle: "vik", name: "Vik Barn", platform: "twitter", followers: 3200000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/vikkstar123", tier: "Rare", available: true },
    { id: '47', handle: "simon", name: "Simon Minter", platform: "twitter", followers: 3600000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/miniminter", tier: "Rare", available: true },
    { id: '48', handle: "jj", name: "JJ Olatunji", platform: "twitter", followers: 8900000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/ksi", tier: "Rare", available: true },
    { id: '49', handle: "speed", name: "Speed", platform: "twitter", followers: 2500000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/ishowspeed", tier: "Rare", available: true },
    { id: '50', handle: "ben", name: "Ben Armstrong", platform: "twitter", followers: 1000000, price: 0.20, boost: 5, image: "https://unavatar.io/twitter/bitboy_crypto", tier: "Rare", available: true },
];
