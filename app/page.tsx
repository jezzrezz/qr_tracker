'use client';
import { useState } from 'react';
import { BarChart3, FlaskConical } from 'lucide-react';
import Pipeline from './components/Pipeline';
import Dashboard from './components/Dashboard';

const views = [
  { name: 'Research pipeline', icon: FlaskConical, subtitle: 'Question the idea. Build the signal. Let the evidence decide.' },
  { name: 'Dashboard', icon: BarChart3, subtitle: 'What the evidence says across researchers, datasets, and research themes.' },
];

export default function App() {
  const [view, setView] = useState(views[0].name);
  const current = views.find((v) => v.name === view)!;

  return (
    <div className="shell">
      <aside>
        <div className="brand">
          <span className="brandmark">α</span>
          <span>MASTER ALPHA<span className="brand-sub">RESEARCH WORKSPACE</span></span>
        </div>
        <nav>
          {views.map((v) => (
            <button key={v.name} className={view === v.name ? 'active' : ''} onClick={() => setView(v.name)}>
              <v.icon size={18} />
              {v.name}
            </button>
          ))}
        </nav>
      </aside>

      <main>
        <div className="content">
          <div className="page-head">
            <div>
              <div className="eyebrow">MASTER ALPHA SEARCH</div>
              <h1>{current.name}</h1>
              <p>{current.subtitle}</p>
            </div>
          </div>
          {view === 'Research pipeline' && <Pipeline />}
          {view === 'Dashboard' && <Dashboard />}
        </div>
      </main>
    </div>
  );
}
