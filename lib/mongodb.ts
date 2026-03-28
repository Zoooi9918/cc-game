import { MongoClient, type Db } from 'mongodb';

const MONGODB_URI = process.env.MONGODB_URI || '';

if (!MONGODB_URI) {
    console.warn('⚠️ MONGODB_URI not set — online features disabled');
}

let cached: { client: MongoClient; db: Db } | null = null;

export async function getDb(): Promise<Db> {
    if (!MONGODB_URI) throw new Error('MONGODB_URI not configured');
    if (cached) return cached.db;

    const client = await MongoClient.connect(MONGODB_URI);
    const db = client.db();
    cached = { client, db };
    return db;
}

export function isDbConfigured(): boolean {
    return !!MONGODB_URI;
}
