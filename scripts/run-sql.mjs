// Runs a .sql file against the Neon database.
// Usage: node --env-file=.env.local scripts/run-sql.mjs sql/schema.sql
import { readFileSync } from 'node:fs';
import pg from 'pg';

const file = process.argv[2];
const client = new pg.Client({ connectionString: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL });
await client.connect();
await client.query(readFileSync(file, 'utf8'));
console.log(`Ran ${file}`);
await client.end();