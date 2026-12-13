// Shows how the tag_feed index changes the work MongoDB does for access pattern 2.
// Usage: npm run nosql:explain
import { MongoClient } from 'mongodb';

const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();
const notes = client.db('qr_tracker').collection('research_notes');

const query = { tags: 'momentum' };   // "recent notes tagged momentum"
const sort = { created_at: -1 };

// $natural forces a full collection scan, as if the index did not exist
for (const [label, hint] of [['WITHOUT index', { $natural: 1 }], ['WITH tag_feed index', 'tag_feed']]) {
  const plan = await notes.find(query).sort(sort).limit(20).hint(hint).explain('executionStats');
  const stats = plan.executionStats;
  console.log(label, {
    plan: JSON.stringify(plan.queryPlanner.winningPlan).match(/COLLSCAN|IXSCAN/)[0],
    docsExamined: stats.totalDocsExamined,
    keysExamined: stats.totalKeysExamined,
    returned: stats.nReturned,
  });
}
await client.close();