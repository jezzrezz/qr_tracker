'use client';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { api, num, statuses } from './api';

// Shapes of the data returned by GET /api/ideas/[id]
type Run = {
  run_id: number; run_name: string; period_start: string; period_end: string;
  is_out_of_sample: boolean; net_sharpe: string; num_trials: number; run_at: string;
};
type Note = {
  _id: string; type: string; author: string; tags: string[]; created_at: string;
  text?: string;
  sections?: { hypothesis: string };
  params?: Record<string, number>;
  result?: { sharpe: number; trials: number };
  snippet?: { language: string; code: string };
};
type IdeaDetail = {
  idea_id: number; title: string; status: string; owner: string; asset_class: string | null;
  datasets: { dataset_id: number; name: string; provider: string; frequency: string }[];
  links: { link_id: number; link_type: string; url: string; label: string | null }[];
  runs: Run[];
  decisions: { decision_id: number; decision: string; rationale: string; decided_by: string; decided_at: string }[];
  notes: Note[];
};

const emptyRun = { run_name: '', period_start: '2024-01-01', period_end: '2026-06-30', net_sharpe: '', num_trials: '1', is_out_of_sample: true };
const date = (d: string) => new Date(d).toLocaleDateString();

// Notes come in 4 shapes (MongoDB documents); show the part that matters for each
function noteBody(n: Note) {
  if (n.type === 'snippet' && n.snippet) return <code>{n.snippet.code}</code>;
  if (n.type === 'experiment' && n.result) return `Params ${JSON.stringify(n.params)} → Sharpe ${n.result.sharpe} over ${n.result.trials} trials`;
  if (n.type === 'hypothesis' && n.sections) return n.sections.hypothesis;
  return n.text;
}

export default function IdeaPanel({ id, onClose }: { id: number; onClose: () => void }) {
  const [idea, setIdea] = useState<IdeaDetail | null>(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [rationale, setRationale] = useState('');
  const [run, setRun] = useState(emptyRun);
  const [noteText, setNoteText] = useState('');
  const [version, setVersion] = useState(0); // bump this to force a reload

  // Load this idea from both databases (one API call)
  useEffect(() => {
    api(`/api/ideas/${id}`)
      .then((data: IdeaDetail) => {
        setIdea(data);
        setStatus(data.status);
      })
      .catch((e) => setError(e.message));
  }, [id, version]);

  // Every form below follows the same pattern: send the change, then reload
  async function save(action: () => Promise<unknown>) {
    try {
      await action();
      setError('');
      setVersion((v) => v + 1);
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const changeStatus = () => save(() => api(`/api/ideas/${id}`, 'PATCH', { status, rationale }).then(() => setRationale('')));
  const addRun = () => save(() => api('/api/runs', 'POST', { ...run, idea_id: id }).then(() => setRun(emptyRun)));
  const addNote = () => save(() => api('/api/notes', 'POST', { idea_id: id, text: noteText, tags: ['manual'] }).then(() => setNoteText('')));

  async function deleteIdea() {
    if (!confirm('Delete this idea, its runs, links, decisions and notes?')) return;
    try {
      await api(`/api/ideas/${id}`, 'DELETE');
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  return (
    <div className="overlay">
      <div className="editor" role="dialog" aria-modal="true" aria-label="Research idea">
        <div className="editor-head">
          <div>
            <span className="tiny">RESEARCH IDEA · {idea?.owner} · {idea?.asset_class || 'No asset class'}</span>
            <h2>{idea?.title || 'Loading…'}</h2>
          </div>
          <button aria-label="Close" className="icon" onClick={onClose}><X size={20} /></button>
        </div>

        {idea && (
          <div className="panel-body">
            {error && <div className="error" role="alert">{error}</div>}

            {/* UPDATE: change status, which also writes to the decision log */}
            <section>
              <h3>Status</h3>
              <div className="inline-form">
                <select value={status} onChange={(e) => setStatus(e.target.value)}>
                  {statuses.map((s) => <option key={s}>{s}</option>)}
                </select>
                <input placeholder="Why? (saved to the decision log)" value={rationale} onChange={(e) => setRationale(e.target.value)} size={40} />
                <button className="secondary" onClick={changeStatus}>Update status</button>
              </div>
            </section>

            {/* CREATE: add a backtest run or optimization batch */}
            <section>
              <h3>Backtest runs <span className="muted">({idea.runs.reduce((s, r) => s + r.num_trials, 0)} trials in total)</span></h3>
              <table>
                <thead><tr><th>RUN</th><th>PERIOD</th><th>SAMPLE</th><th>NET SHARPE</th><th>TRIALS</th><th>RECORDED</th></tr></thead>
                <tbody>
                  {idea.runs.map((r) => (
                    <tr key={r.run_id}>
                      <td>{r.run_name}</td>
                      <td>{date(r.period_start)} – {date(r.period_end)}</td>
                      <td>{r.is_out_of_sample ? 'Out-of-sample' : 'In-sample'}</td>
                      <td className="mono">{num(r.net_sharpe)}</td>
                      <td className="mono">{r.num_trials}</td>
                      <td>{date(r.run_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="inline-form">
                <input placeholder="Run name" value={run.run_name} onChange={(e) => setRun({ ...run, run_name: e.target.value })} />
                <input type="date" value={run.period_start} onChange={(e) => setRun({ ...run, period_start: e.target.value })} />
                <input type="date" value={run.period_end} onChange={(e) => setRun({ ...run, period_end: e.target.value })} />
                <input placeholder="Net Sharpe" type="number" step="0.01" value={run.net_sharpe} onChange={(e) => setRun({ ...run, net_sharpe: e.target.value })} />
                <input placeholder="Trials" type="number" min="1" value={run.num_trials} onChange={(e) => setRun({ ...run, num_trials: e.target.value })} />
                <label className="muted">
                  <input type="checkbox" checked={run.is_out_of_sample} onChange={(e) => setRun({ ...run, is_out_of_sample: e.target.checked })} /> Out-of-sample
                </label>
                <button className="secondary" onClick={addRun}>Add run</button>
              </div>
            </section>

            <section className="grid-2">
              <div>
                <h3>Datasets</h3>
                {idea.datasets.map((d) => <div className="note" key={d.dataset_id}>{d.name} <span className="muted">· {d.provider}, {d.frequency}</span></div>)}
              </div>
              <div>
                <h3>Code links</h3>
                {idea.links.map((l) => (
                  <div className="note" key={l.link_id}>
                    <span className="badge">{l.link_type}</span> <a href={l.url} target="_blank" rel="noreferrer">{l.label || l.url}</a>
                  </div>
                ))}
              </div>
            </section>

            <section>
              <h3>Decision log</h3>
              {idea.decisions.map((d) => (
                <div className="note" key={d.decision_id}><b>{d.decision}</b> · {d.rationale} <span className="muted">— {d.decided_by}, {date(d.decided_at)}</span></div>
              ))}
              {idea.decisions.length === 0 && <p className="muted">No decisions yet.</p>}
            </section>

            {/* NoSQL: notebook entries from MongoDB, newest first */}
            <section>
              <h3>Research notebook <span className="muted">(MongoDB · {idea.notes.length} entries)</span></h3>
              <div className="inline-form">
                <input placeholder="Add an observation…" value={noteText} onChange={(e) => setNoteText(e.target.value)} size={60} />
                <button className="secondary" onClick={addNote}>Add note</button>
              </div>
              {idea.notes.map((n) => (
                <div className="note" key={n._id}>
                  <span className="badge">{n.type}</span> <span className="muted">{date(n.created_at)} · {n.tags.join(', ')}</span>
                  <div>{noteBody(n)}</div>
                </div>
              ))}
            </section>

            {/* DELETE */}
            <section>
              <button className="danger" onClick={deleteIdea}>Delete this idea</button>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
