// Creates the secondary indexes on research_notes.
// Usage: npm run nosql:indexes
import { MongoClient } from 'mongodb';

const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();
const notes = client.db('qr_tracker').collection('research_notes');

// Access pattern 1: "show the notebook for idea X, newest first"
await notes.createIndex({ idea_id: 1, created_at: -1 }, { name: 'idea_timeline' });

// Access pattern 2: "show the most recent notes tagged Y" (tags is an array -> multikey index)
await notes.createIndex({ tags: 1, created_at: -1 }, { name: 'tag_feed' });

console.log(await notes.indexes());
await client.close();