import { NextApiRequest, NextApiResponse } from 'next';
import clientPromise from '@/lib/mongodb';
import { verifyAdminAuth } from '@/lib/adminAuth';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    const client = await clientPromise;
    const db = client.db(process.env.MONGODB_DB_NAME || "baseminiappv2");
    const questionsCollection = db.collection("questions");

    if (req.method === 'GET') {
        const questions = await questionsCollection.find({}).toArray();
        console.log(`[ADMIN] Fetched ${questions.length} questions`);
        return res.status(200).json({ questions });
    }

    if (req.method === 'POST') {
        if (!verifyAdminAuth(req, res)) {
            return;
        }
        const { action, question } = req.body;

        if (action === 'add') {
            if (!question || !question.id) {
                return res.status(400).json({ error: 'Invalid question object' });
            }
            await questionsCollection.insertOne(question);
            const allQuestions = await questionsCollection.find({}).toArray();
            console.log("[ADMIN] Question Added:", question.id);
            return res.status(200).json({ success: true, questions: allQuestions });
        }

        if (action === 'delete') {
            const { id } = req.body;
            await questionsCollection.deleteOne({ id: id });
            const allQuestions = await questionsCollection.find({}).toArray();
            console.log("[ADMIN] Question Deleted:", id);
            return res.status(200).json({ success: true, questions: allQuestions });
        }

        if (action === 'update') {
            const { id } = question;
            const result = await questionsCollection.updateOne({ id: id }, { $set: question });
            if (result.matchedCount > 0) {
                const allQuestions = await questionsCollection.find({}).toArray();
                console.log("[ADMIN] Question Updated:", id);
                return res.status(200).json({ success: true, questions: allQuestions });
            }
            return res.status(404).json({ error: "Question not found" });
        }

        return res.status(400).json({ error: 'Invalid action' });
    }

    return res.status(405).json({ error: 'Method not allowed' });
}
