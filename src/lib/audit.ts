import clientPromise from '@/lib/mongodb';

export const logAdminAction = async (action: string, details: any, adminUser: string = 'system') => {
    try {
        const client = await clientPromise;
        const db = client.db(process.env.MONGODB_DB_NAME || "base_miniapp");

        await db.collection('audit_logs').insertOne({
            action,
            details,
            adminUser,
            timestamp: new Date().toISOString()
        });

        console.log(`[Audit] ${action}:`, details);
    } catch (e) {
        console.error("Failed to write audit log:", e);
    }
};
