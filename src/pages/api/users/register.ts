import type { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    const { wallet, username } = req.body;

    if (!wallet) {
        return res.status(400).json({ error: 'Missing wallet address' });
    }

    const walletAddress = wallet.toLowerCase();

    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
        const usersCol = db.collection("users");

        // Check if user already exists
        const existingUser = await usersCol.findOne({
            $or: [
                { wallet_address: { $regex: new RegExp(`^${walletAddress}$`, 'i') } },
                { wallet: { $regex: new RegExp(`^${walletAddress}$`, 'i') } }
            ]
        });

        if (existingUser) {
            return res.status(200).json({
                message: 'User already exists',
                user: existingUser
            });
        }

        // Create new user
        const newUser = {
            wallet_address: walletAddress,
            wallet: walletAddress, // Ensure 'wallet' field is populated for legacy index
            username: username || `User_${walletAddress.slice(0, 6)}`,
            created_at: new Date(),
            xp: 0,
            streak: 0,
            last_check_in: null,
            badges: [],
            squads: [],
            // Initialize social fields as empty/null
            farcaster_id: null,
            x_handle: null,
            updated_at: new Date()
        };

        await usersCol.insertOne(newUser);

        console.log(`[Register] New user created: ${walletAddress}`);

        return res.status(201).json({
            message: 'User registered successfully',
            user: newUser
        });

    } catch (error) {
        console.error("Registration Error:", error);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
}
