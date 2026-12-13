import { sql } from '@/lib/db';

// GET /api/ideas?q=momentum&status=Validated
// The pipeline table: each idea + its owner + a summary of its backtest runs (3 tables).
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const q = params.get('q') ?? '';
  const status = params.get('status') ?? '';

  const { rows } = await sql.query(
    `SELECT i.idea_id, i.title, i.status, i.asset_class, i.expected_sharpe, i.data_quality,
            r.name                                              AS owner,
            COUNT(b.run_id)                                     AS run_count,
            COALESCE(SUM(b.num_trials), 0)                      AS total_trials,
            MAX(b.net_sharpe) FILTER (WHERE b.is_out_of_sample) AS best_oos_sharpe,
            MAX(b.run_at)                                       AS last_run_at
     FROM ideas i
     JOIN researchers r        ON r.researcher_id = i.owner_id
     LEFT JOIN backtest_runs b ON b.idea_id = i.idea_id
     WHERE (i.title ILIKE $1 OR r.name ILIKE $1)
       AND ($2 = '' OR i.status = $2)
     GROUP BY i.idea_id, r.name
     ORDER BY i.updated_at DESC, i.idea_id DESC`,
    [`%${q}%`, status]
  );
  return Response.json(rows);
}

// POST /api/ideas  { title, status, asset_class, expected_sharpe, data_quality }
export async function POST(req: Request) {
  const b = await req.json();
  try {
    const { rows } = await sql.query(
      `INSERT INTO ideas (owner_id, title, status, asset_class, expected_sharpe, data_quality)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [b.owner_id || 1, b.title, b.status || 'Untested', b.asset_class || null, b.expected_sharpe || null, b.data_quality || null]
    );
    return Response.json(rows[0], { status: 201 });
  } catch (e) {
    // e.g. a CHECK constraint rejected the status or data_quality
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
