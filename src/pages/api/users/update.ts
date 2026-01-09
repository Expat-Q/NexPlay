import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { ObjectId } from 'mongodb';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        res.setHeader('Allow', ['POST']);
        return res.status(405).end(`Method ${req.method} Not Allowed`);
    }

    // Address comes from body now
    const { address, x_handle, farcaster_id, base_app_link } = req.body;

    if (!address || typeof address !== 'string') {
        return res.status(400).json({ error: 'Invalid address' });
    }

    try {
        const client = await clientPromise;
        const db = client.db("baseminiappv2");
        const usersCollection = db.collection("users");

        // Validate inputs (basic sanitization)
        const updateFields: any = {};
        if (x_handle !== undefined) updateFields.x_handle = x_handle;
        if (farcaster_id !== undefined) updateFields.farcaster_id = farcaster_id;
        if (base_app_link !== undefined) updateFields.base_app_link = base_app_link;

        const result = await usersCollection.updateOne(
            { wallet: address.toLowerCase() },
            {
                $set: updateFields,
                $setOnInsert: {
                    createdAt: new Date(),
                    wallet: address.toLowerCase() // Ensure wallet is set on insert
                }
            },
            { upsert: true }
        );

        // if (result.matchedCount === 0) ... (removed)

        const updatedUser = await usersCollection.findOne({ wallet: address.toLowerCase() });

        return res.status(200).json({ success: true, user: updatedUser });
    } catch (error) {
        console.error("Error updating user profile:", error);
        return res.status(500).json({ error: 'Internal Server Error' });
    }
}
