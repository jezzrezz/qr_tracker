import { sql } from '@/lib/db';

// GET /api/dashboard?from=2026-01-01&to=2026-12-31
// The numbers behind the dashboard charts. Every query respects the run-date range.
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const from = params.get('from') || '2000-01-01';
  const to = params.get('to') || '2100-01-01';

  // 1. Researcher leaderboard: researchers + ideas + backtest_runs, ranked by out-of-sample Sharpe
  const leaderboard = await sql.query(
    `SELECT r.name,
            COUNT(DISTINCT i.idea_id)                                      AS ideas,
            SUM(b.num_trials)                                              AS total_trials,
            ROUND(AVG(b.net_sharpe) FILTER (WHERE b.is_out_of_sample), 2) AS avg_oos_sharpe,
            RANK() OVER (ORDER BY AVG(b.net_sharpe) FILTER (WHERE b.is_out_of_sample) DESC NULLS LAST) AS rank
     FROM researchers r
     JOIN ideas i         ON i.owner_id = r.researcher_id
     JOIN backtest_runs b ON b.idea_id = i.idea_id
     WHERE b.run_at::date BETWEEN $1::date AND $2::date
     GROUP BY r.researcher_id, r.name
     ORDER BY rank`,
    [from, to]
  );

  // 2. Dataset usage: datasets + idea_datasets + ideas + backtest_runs
  const datasets = await sql.query(
    `SELECT d.name,
            COUNT(DISTINCT i.idea_id)                                      AS ideas,
            ROUND(AVG(b.net_sharpe) FILTER (WHERE b.is_out_of_sample), 2) AS avg_oos_sharpe
     FROM datasets d
     JOIN idea_datasets x      ON x.dataset_id = d.dataset_id
     JOIN ideas i              ON i.idea_id = x.idea_id
     LEFT JOIN backtest_runs b ON b.idea_id = i.idea_id AND b.run_at::date BETWEEN $1::date AND $2::date
     GROUP BY d.dataset_id, d.name
     ORDER BY ideas DESC, d.name`,
    [from, to]
  );

  // 3. Multiple-testing view: how many trials each idea took vs. its best Sharpe
  const trials = await sql.query(
    `SELECT i.title, r.name AS owner,
            SUM(b.num_trials)  AS total_trials,
            MAX(b.net_sharpe)  AS best_sharpe
     FROM ideas i
     JOIN researchers r   ON r.researcher_id = i.owner_id
     JOIN backtest_runs b ON b.idea_id = i.idea_id
     WHERE b.run_at::date BETWEEN $1::date AND $2::date
     GROUP BY i.idea_id, i.title, r.name
     ORDER BY total_trials DESC`,
    [from, to]
  );

  return Response.json({ leaderboard: leaderboard.rows, datasets: datasets.rows, trials: trials.rows });
}
