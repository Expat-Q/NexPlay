import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
    }

    const { wallet, username } = req.body;

    if (!wallet || typeof wallet !== 'string') {
        return res.status(400).json({ error: 'Invalid wallet address' });
    }

    const userAddressRaw = wallet.toLowerCase();

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "base-miniapp");

        // Check if user already exists
        const existingUser = await db.collection("users").findOne({ wallet_address: userAddressRaw });

        if (existingUser) {
            return res.status(200).json({ message: "User already exists", user: existingUser });
        }

        const newUser = {
            wallet_address: userAddressRaw,
            username: username || "User",
            created_at: new Date().toISOString(),
            streaks: 0,
            badges: [],
            // Add other default fields as needed
        };

        await db.collection("users").insertOne(newUser);

        console.log(`[Register] New user registered: ${userAddressRaw}`);

        return res.status(201).json({ message: "User registered successfully", user: newUser });

    } catch (error) {
        console.error("Error registering user:", error);
        return res.status(500).json({ error: "Failed to register user" });
    }
}
