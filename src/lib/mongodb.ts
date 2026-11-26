import { MongoClient } from 'mongodb';
import dns from 'dns';

if (
    process.env.NODE_ENV !== 'production' &&
    process.platform === 'win32'
) {
    try {
        dns.setServers(['8.8.8.8', '8.8.4.4', '1.1.1.1']);
    } catch (e) {
        // Ignore if custom DNS cannot be set
    }
}

if (!process.env.MONGODB_URI) {
    // console.error('Invalid/Missing environment variable: "MONGODB_URI"');
}

const uri = process.env.MONGODB_URI || "MISSING_URI";
const options = {
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 15000,
    socketTimeoutMS: 30000,
    maxPoolSize: 10,
    minPoolSize: 1,
};

let client: MongoClient;
let clientPromise: Promise<MongoClient>;

if (!process.env.MONGODB_URI) {
    clientPromise = Promise.reject(new Error("Invalid/Missing environment variable: 'MONGODB_URI'"));
} else {
    // In serverless & development environments, reuse global promise to avoid cold-start connection penalties
    if (!(global as any)._mongoClientPromise) {
        client = new MongoClient(uri, options);
        (global as any)._mongoClientPromise = client.connect().catch((err) => {
            console.error('[MongoDB] Connection initialization failed:', err.message);
            // Delete cache on failure so future invocations can retry rather than staying permanently rejected
            delete (global as any)._mongoClientPromise;
            throw err;
        });
    }
    clientPromise = (global as any)._mongoClientPromise;
}

// Export a module-scoped MongoClient promise. By doing this in a
// separate module, the client can be shared across functions.
export default clientPromise;
