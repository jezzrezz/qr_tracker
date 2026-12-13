import { sql, mongo } from '@/lib/db';

type Context = { params: Promise<{ id: string }> };

// GET /api/ideas/3 -> everything about one idea, from both databases
export async function GET(_req: Request, { params }: Context) {
  const id = Number((await params).id);

  const idea = await sql.query(
    `SELECT i.*, r.name AS owner
     FROM ideas i JOIN researchers r ON r.researcher_id = i.owner_id
     WHERE i.idea_id = $1`,
    [id]
  );
  if (idea.rows.length === 0) return Response.json({ error: 'Idea not found' }, { status: 404 });

  const datasets = await sql.query(
    `SELECT d.* FROM datasets d
     JOIN idea_datasets x ON x.dataset_id = d.dataset_id
     WHERE x.idea_id = $1 ORDER BY d.name`,
    [id]
  );
  const links = await sql.query(`SELECT * FROM code_links WHERE idea_id = $1 ORDER BY link_id`, [id]);
  const runs = await sql.query(`SELECT * FROM backtest_runs WHERE idea_id = $1 ORDER BY run_at DESC`, [id]);
  const decisions = await sql.query(
    `SELECT d.*, r.name AS decided_by FROM decisions d
     JOIN researchers r ON r.researcher_id = d.researcher_id
     WHERE d.idea_id = $1 ORDER BY d.decided_at DESC`,
    [id]
  );

  // NoSQL access pattern 1: this idea's notebook, newest first (served by the idea_timeline index)
  const notes = await (await mongo())
    .collection('research_notes')
    .find({ idea_id: id })
    .sort({ created_at: -1 })
    .limit(50)
    .toArray();

  return Response.json({
    ...idea.rows[0],
    datasets: datasets.rows,
    links: links.rows,
    runs: runs.rows,
    decisions: decisions.rows,
    notes,
  });
}

// Which decision gets logged when an idea moves to each status
const decisionFor: Record<string, string> = {
  Untested: 'Revisit',
  'In progress': 'Revisit',
  Validated: 'Advance',
  Deployed: 'Deploy',
  Rejected: 'Reject',
};

// PATCH /api/ideas/3  { status, rationale }
// Changes the status AND logs the decision. A transaction makes it all-or-nothing.
export async function PATCH(req: Request, { params }: Context) {
  const id = Number((await params).id);
  const { status, rationale } = await req.json();

  const client = await sql.connect();
  try {
    await client.query('BEGIN');
    await client.query(`UPDATE ideas SET status = $1, updated_at = now() WHERE idea_id = $2`, [status, id]);
    await client.query(
      `INSERT INTO decisions (idea_id, researcher_id, decision, rationale) VALUES ($1, 1, $2, $3)`,
      [id, decisionFor[status], rationale || `Status changed to ${status}`]
    );
    await client.query('COMMIT');
    return Response.json({ ok: true });
  } catch (e) {
    await client.query('ROLLBACK');
    return Response.json({ error: (e as Error).message }, { status: 400 });
  } finally {
    client.release();
  }
}

// DELETE /api/ideas/3
// Postgres deletes the idea's runs, links and decisions itself (ON DELETE CASCADE).
// MongoDB has no foreign keys, so we delete the idea's notes ourselves.
export async function DELETE(_req: Request, { params }: Context) {
  const id = Number((await params).id);
  await sql.query(`DELETE FROM ideas WHERE idea_id = $1`, [id]);
  await (await mongo()).collection('research_notes').deleteMany({ idea_id: id });
  return Response.json({ ok: true });
}
