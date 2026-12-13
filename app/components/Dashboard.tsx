'use client';
import { useEffect, useState } from 'react';
import { api, num } from './api';

type Leader = { name: string; ideas: string; total_trials: string; avg_oos_sharpe: string | null; rank: string };
type DatasetUse = { name: string; ideas: string; avg_oos_sharpe: string | null };
type Trials = { title: string; owner: string; total_trials: string; best_sharpe: string };
type TagCount = { _id: string; count: number };
type Note = { _id: string; idea_id: number; type: string; tags: string[]; created_at: string; text?: string };

// A simple horizontal bar chart: one row per item, bar width = value / largest value
function Bars<T>({ rows, label, value, note }: {
  rows: T[]; label: (r: T) => string; value: (r: T) => number; note: (r: T) => string;
}) {
  const max = Math.max(...rows.map(value), 0.0001);
  return (
    <div className="bars">
      {rows.map((r, i) => (
        <div className="bar-row" key={i}>
          <span className="bar-label">{label(r)}</span>
          <div className="bar-track"><div className="bar-fill" style={{ width: `${(Math.max(value(r), 0) / max) * 100}%` }} /></div>
          <span className="bar-value">{note(r)}</span>
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const [from, setFrom] = useState('2026-01-01');
  const [to, setTo] = useState('2026-12-31');
  const [sqlData, setSqlData] = useState<{ leaderboard: Leader[]; datasets: DatasetUse[]; trials: Trials[] } | null>(null);
  const [tag, setTag] = useState('momentum');
  const [nosqlData, setNosqlData] = useState<{ recent: Note[]; tagCounts: TagCount[] } | null>(null);
  const [error, setError] = useState('');

  // SQL charts: reload whenever the date range changes
  useEffect(() => {
    api(`/api/dashboard?from=${from}&to=${to}`).then(setSqlData).catch((e) => setError(e.message));
  }, [from, to]);

  // NoSQL chart: reload whenever a different tag is picked
  useEffect(() => {
    api(`/api/notes?tag=${encodeURIComponent(tag)}`).then(setNosqlData).catch((e) => setError(e.message));
  }, [tag]);

  return (
    <>
      {error && <div className="error" role="alert">{error}</div>}

      <div className="panel padded inline-form">
        <b>Backtest runs recorded between</b>
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
        <b>and</b>
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
      </div>

      {sqlData && (
        <div className="grid-2">
          {/* Output 1 — SQL: researchers + ideas + backtest_runs */}
          <div className="panel padded">
            <div className="section-title"><h2>Researcher leaderboard</h2><span className="muted">avg out-of-sample Sharpe</span></div>
            <Bars
              rows={sqlData.leaderboard}
              label={(r) => `#${r.rank} ${r.name}`}
              value={(r) => Number(r.avg_oos_sharpe)}
              note={(r) => `${num(r.avg_oos_sharpe)} · ${r.total_trials} trials`}
            />
            {sqlData.leaderboard.length === 0 && <p className="muted">No runs in this date range.</p>}
          </div>

          {/* Output 2 — SQL: datasets + idea_datasets + ideas + backtest_runs */}
          <div className="panel padded">
            <div className="section-title"><h2>Dataset usage</h2><span className="muted">ideas using each dataset</span></div>
            <Bars
              rows={sqlData.datasets}
              label={(r) => r.name}
              value={(r) => Number(r.ideas)}
              note={(r) => `${r.ideas} ideas · OOS ${num(r.avg_oos_sharpe)}`}
            />
          </div>
        </div>
      )}

      {sqlData && (
        <div className="panel padded" style={{ marginBottom: 22 }}>
          {/* Output 3 — SQL: the multiple-testing view */}
          <div className="section-title"><h2>Trials vs. best Sharpe</h2><span className="muted">more trials = weaker evidence for the same Sharpe</span></div>
          <Bars
            rows={sqlData.trials}
            label={(r) => r.title}
            value={(r) => Number(r.total_trials)}
            note={(r) => `${r.total_trials} trials · best ${num(r.best_sharpe)}`}
          />
        </div>
      )}

      {nosqlData && (
        <div className="grid-2">
          {/* Output 4 — NoSQL: tag counts from a MongoDB aggregation; click a tag to filter */}
          <div className="panel padded">
            <div className="section-title"><h2>Research themes</h2><span className="muted">MongoDB · click a tag</span></div>
            <Bars
              rows={nosqlData.tagCounts}
              label={(r) => (r._id === tag ? `▶ ${r._id}` : r._id)}
              value={(r) => r.count}
              note={(r) => `${r.count} notes`}
            />
            <div className="inline-form">
              {nosqlData.tagCounts.map((t) => (
                <button key={t._id} className={t._id === tag ? 'primary' : 'secondary'} onClick={() => setTag(t._id)}>{t._id}</button>
              ))}
            </div>
          </div>

          {/* Recent notes for the selected tag (uses the tag_feed index) */}
          <div className="panel padded">
            <div className="section-title"><h2>Latest “{tag}” notes</h2><span className="muted">tag_feed index</span></div>
            {nosqlData.recent.map((n) => (
              <div className="note" key={n._id}>
                <span className="badge">{n.type}</span> <span className="muted">idea #{n.idea_id} · {new Date(n.created_at).toLocaleDateString()}</span>
                {n.text && <div>{n.text}</div>}
              </div>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
