import { sql } from '@/lib/db';

// POST /api/runs  { idea_id, run_name, period_start, period_end, is_out_of_sample,
//                   net_sharpe, max_drawdown_pct, annual_turnover, num_trials, commit_sha }
// Records a backtest (or an optimization batch of num_trials trials).
export async function POST(req: Request) {
  const b = await req.json();
  try {
    const { rows } = await sql.query(
      `INSERT INTO backtest_runs
         (idea_id, run_name, period_start, period_end, is_out_of_sample,
          net_sharpe, max_drawdown_pct, annual_turnover, num_trials, commit_sha)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING *`,
      [
        b.idea_id, b.run_name, b.period_start, b.period_end, Boolean(b.is_out_of_sample),
        b.net_sharpe, b.max_drawdown_pct || null, b.annual_turnover || null, b.num_trials || 1, b.commit_sha || null,
      ]
    );
    await sql.query(`UPDATE ideas SET updated_at = now() WHERE idea_id = $1`, [b.idea_id]);
    return Response.json(rows[0], { status: 201 });
  } catch (e) {
    // e.g. period_end before period_start, or num_trials < 1
    return Response.json({ error: (e as Error).message }, { status: 400 });
  }
}
