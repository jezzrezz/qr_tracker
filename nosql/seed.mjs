// Seeds MongoDB with research notebook entries and templates.
// Usage: npm run nosql:seed   (safe to re-run: it clears both collections first)
import { MongoClient } from 'mongodb';

const client = new MongoClient(process.env.MONGODB_URI);
await client.connect();
const db = client.db('qr_tracker');
const notes = db.collection('research_notes');
const templates = db.collection('templates');

await notes.deleteMany({});
await templates.deleteMany({});

// ---------- 1. Templates: each template has its own list of sections ----------
await templates.insertMany([
  {
    name: 'Core alpha research',
    description: 'A complete path from observation to decision.',
    sections: [
      { key: 'hypothesis', label: 'Testable hypothesis' },
      { key: 'mechanism', label: 'Economic mechanism' },
      { key: 'falsification', label: 'Rejection criteria' },
      { key: 'robustness', label: 'Robustness checks' },
    ],
  },
  {
    name: 'Independent replication',
    description: 'Reproduce a finding before extending it.',
    sections: [
      { key: 'source', label: 'Original study' },
      { key: 'claim', label: 'Original claim' },
      { key: 'differences', label: 'Data and method differences' },
    ],
  },
  {
    name: 'Deployment review',
    description: 'Challenge an idea before committing risk.',
    sections: [
      { key: 'paper_trial', label: 'Paper trial results' },
      { key: 'execution', label: 'Execution dependencies' },
      { key: 'monitoring', label: 'Live metrics and kill switch' },
      { key: 'rollback', label: 'Rollback plan' },
      { key: 'approvals', label: 'Required approvals' },
    ],
  },
]);

// ---------- 2. Research notes: notebook entries of 4 different shapes ----------
// Simple seeded random numbers, so the data is the same every run.
let seed = 42;
function random() {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
}
const pick = (list) => list[Math.floor(random() * list.length)];

// idea_id (from Postgres) -> owner and topic tags
const ideas = {
  1:  { author: 'Jesse Fisher', tags: ['equities', 'live', 'momentum'] },
  2:  { author: 'Jesse Fisher', tags: ['futures', 'live', 'intraday'] },
  3:  { author: 'Jesse Fisher', tags: ['futures', 'intraday', 'time-of-day'] },
  4:  { author: 'Jesse Fisher', tags: ['equities', 'machine-learning', 'idiosyncratic'] },
  5:  { author: 'Jesse Fisher', tags: ['equities', 'short-interest', 'long-short'] },
  6:  { author: 'Alex Rivera',  tags: ['futures', 'overnight', 'intraday'] },
  7:  { author: 'Alex Rivera',  tags: ['crypto', 'carry'] },
  8:  { author: 'Alex Rivera',  tags: ['volatility', 'carry'] },
  9:  { author: 'Priya Shah',   tags: ['equities', 'momentum', 'sectors'] },
  10: { author: 'Priya Shah',   tags: ['equities', 'earnings', 'small-caps'] },
};
const extraTags = ['costs', 'regime', 'risk', 'data-quality', 'robustness'];

const docs = [];
for (let i = 0; i < 400; i++) {
  const ideaId = 1 + Math.floor(random() * 10);
  const idea = ideas[ideaId];
  const type = pick(['observation', 'hypothesis', 'experiment', 'snippet']);

  // Fields every entry has
  const doc = {
    idea_id: ideaId,
    type,
    author: idea.author,
    tags: random() < 0.4 ? [...idea.tags, pick(extraTags)] : [...idea.tags],
    created_at: new Date(Date.UTC(2026, 0, 1) + random() * 340 * 24 * 60 * 60 * 1000),
  };

  // Fields that depend on the entry type (this is why the data fits a document store)
  if (type === 'observation') {
    doc.text = pick([
      'Signal weakens noticeably in high-VIX regimes.',
      'Most of the return comes from the first hour after the open.',
      'Turnover is higher than expected; costs may eat the edge.',
      'Results look stable across the 2018 and 2022 drawdowns.',
    ]);
  } else if (type === 'hypothesis') {
    doc.sections = {
      hypothesis: 'The effect predicts next-period returns in the stated direction.',
      mechanism: pick(['Slow-moving capital', 'Risk premium for bearing crash risk', 'Behavioral underreaction']),
      falsification: 'Reject if out-of-sample Sharpe after costs is below 0.3.',
    };
  } else if (type === 'experiment') {
    doc.params = { lookback_days: pick([20, 60, 120, 252]), threshold: pick([0.5, 1, 1.5, 2]) };
    doc.result = { sharpe: Math.round((random() * 2 - 0.2) * 100) / 100, trials: 1 + Math.floor(random() * 200) };
  } else {
    doc.snippet = {
      language: 'python',
      code: pick([
        'signal = close.pct_change(lookback).rank(pct=True)',
        'weights = signal.sub(signal.mean()).div(signal.abs().sum())',
        'if self.Time.hour < 10: return  # skip the first trading hour',
      ]),
    };
  }
  docs.push(doc);
}
await notes.insertMany(docs);

console.log(`Inserted ${await templates.countDocuments()} templates and ${await notes.countDocuments()} research notes`);
await client.close();