// Shared database connections, used by every API route.
import { Pool } from 'pg';
import { MongoClient } from 'mongodb';

// Postgres: a pool keeps a few connections open and reuses them across requests
export const sql = new Pool({ connectionString: process.env.DATABASE_URL });

// MongoDB: one client for the whole app; connect() does nothing if already connected
const mongoClient = new MongoClient(process.env.MONGODB_URI!);

export async function mongo() {
  await mongoClient.connect();
  return mongoClient.db('qr_tracker');
}
