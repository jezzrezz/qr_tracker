'use client';
import { useEffect, useState } from 'react';
import { Plus, Search, SlidersHorizontal } from 'lucide-react';
import { api, num, statuses } from './api';
import IdeaPanel from './IdeaPanel';

type IdeaRow = {
  idea_id: number;
  title: string;
  status: string;
  owner: string;
  run_count: string;
  total_trials: string;
  best_oos_sharpe: string | null;
};

export default function Pipeline() {
  const [ideas, setIdeas] = useState<IdeaRow[]>([]);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('');
  const [newTitle, setNewTitle] = useState('');
  const [openId, setOpenId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0); // bump this to force a reload
  const reload = () => setVersion((v) => v + 1);

  // Ask the SQL database for ideas matching the search box and status filter.
  // Runs again whenever the search text, the filter, or `version` changes.
  useEffect(() => {
    api(`/api/ideas?q=${encodeURIComponent(query)}&status=${encodeURIComponent(status)}`)
      .then(setIdeas)
      .catch((e) => setError(e.message));
  }, [query, status, version]);

  async function addIdea() {
    if (!newTitle.trim()) return;
    try {
      await api('/api/ideas', 'POST', { title: newTitle.trim() });
      setNewTitle('');
      reload();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const totalTrials = ideas.reduce((sum, i) => sum + Number(i.total_trials), 0);
  const stats = [
    ['Ideas shown', ideas.length],
    ['In progress', ideas.filter((i) => i.status === 'In progress').length],
    ['Validated or deployed', ideas.filter((i) => i.status === 'Validated' || i.status === 'Deployed').length],
    ['Total backtest trials', totalTrials],
  ];

  return (
    <>
      {error && <div className="error" role="alert">{error}</div>}

      <div className="stats">
        {stats.map(([label, value]) => (
          <div className="stat" key={label}>
            <div>{label}</div>
            <strong>{value}</strong>
          </div>
        ))}
      </div>

      <div className="panel">
        <div className="toolbar">
          <div className="search">
            <Search size={16} />
            <input
              placeholder="Search ideas or owners…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Search ideas"
            />
          </div>
          <div className="filters">
            <SlidersHorizontal size={15} />
            <select aria-label="Filter status" value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {statuses.map((s) => <option key={s}>{s}</option>)}
            </select>
            <input
              className="secondary"
              placeholder="New idea title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
            <button className="primary" onClick={addIdea}><Plus size={15} />Add idea</button>
          </div>
        </div>

        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>RESEARCH IDEA</th><th>OWNER</th><th>STATUS</th><th>RUNS</th><th>TOTAL TRIALS</th><th>BEST OOS SHARPE</th>
              </tr>
            </thead>
            <tbody>
              {ideas.map((i) => (
                <tr key={i.idea_id}>
                  <td><button className="title-link" onClick={() => setOpenId(i.idea_id)}>{i.title}</button></td>
                  <td>{i.owner}</td>
                  <td><span className={'badge ' + i.status.toLowerCase().replace(' ', '-')}><i />{i.status}</span></td>
                  <td className="mono">{i.run_count}</td>
                  <td className="mono">{i.total_trials}</td>
                  <td className="mono">{num(i.best_oos_sharpe)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {ideas.length === 0 && <div className="empty"><h3>No ideas match</h3><p>Try a different search or status.</p></div>}
        </div>
      </div>

      {openId !== null && (
        <IdeaPanel
          id={openId}
          onClose={() => {
            setOpenId(null);
            reload(); // refresh the table in case the idea changed
          }}
        />
      )}
    </>
  );
}
