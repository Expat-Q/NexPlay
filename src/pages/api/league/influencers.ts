import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { INFLUENCERS } from '@/data/influencers';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    try {
        const client = await clientPromise;
        const db = client.db("crypto-league"); // Assuming DB name, or default from URI
        const collection = db.collection("influencers");

        if (req.method === 'GET') {
            // Check if seeded
            const count = await collection.countDocuments();
            if (count === 0) {
                console.log("Seeding influencers...");
                // Add timestamp to mock data
                const seeded = INFLUENCERS.map(i => ({ ...i, createdAt: new Date() }));
                await collection.insertMany(seeded);
            }

            const influencers = await collection.find({}).toArray();
            return res.status(200).json({ influencers });
        }

        else if (req.method === 'POST') {
            const { handle, name, price, boost, followers, platform, tier, image } = req.body;

            // Basic validation
            if (!handle || !price) {
                return res.status(400).json({ error: "Missing required fields" });
            }

            const newInfluencer = {
                handle,
                name: name || handle,
                price: parseFloat(price),
                boost: parseInt(boost) || 0,
                followers: parseInt(followers) || 0,
                platform: platform || 'twitter',
                tier: tier || 'Common',
                image: image || `https://unavatar.io/twitter/${handle}`,
                available: true,
                createdAt: new Date()
            };

            await collection.insertOne(newInfluencer);
            return res.status(201).json({ success: true, influencer: newInfluencer });
        }

        else if (req.method === 'PUT') {
            const { id, handle, ...updates } = req.body;
            // Identify by handle (since that's our consistent ID in frontend) or _id if needed
            // The frontend roster uses handle as ID often.

            if (!handle) return res.status(400).json({ error: "Handle required" });

            await collection.updateOne(
                { handle: handle },
                { $set: updates }
            );
            return res.status(200).json({ success: true });
        }

        else if (req.method === 'DELETE') {
            const { handle } = req.query;
            if (!handle) return res.status(400).json({ error: "Handle required" });

            await collection.deleteOne({ handle: handle });
            return res.status(200).json({ success: true });
        }

        else {
            return res.status(405).json({ error: 'Method not allowed' });
        }

    } catch (error) {
        console.error("Influencer API Error:", error);
        return res.status(500).json({ error: "Internal Server Error" });
    }
}
