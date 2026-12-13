-- Master Alpha Search: seed data
-- Run right after schema.sql (npm run db:reset), so ids start at 1.
-- Ideas 1-5 are my real research ideas; the rest of the data is made up for the demo.

-- 1. People
INSERT INTO researchers (name, email) VALUES
  ('Jesse Fisher', 'jesse@example.com'),   -- 1
  ('Alex Rivera',  'alex@example.com'),    -- 2
  ('Priya Shah',   'priya@example.com');   -- 3

-- 2. Ideas (1-5 are mine, 6-10 belong to the made-up collaborators)
INSERT INTO ideas (owner_id, title, status, asset_class, expected_sharpe, data_quality, created_at) VALUES
  (1, 'GTF live Strat',                   'Deployed',    'US equities',   1.40, 4, '2026-03-02'),  -- 1
  (1, 'NDM Bias',                         'Deployed',    'Index futures', 1.10, 4, '2026-04-15'),  -- 2
  (1, 'NYX (with time constraints)',      'Validated',   'Index futures', 0.95, 3, '2026-06-01'),  -- 3
  (1, 'IDIO Return Prediction (mariner)', 'In progress', 'US equities',   0.80, 3, '2026-08-20'),  -- 4
  (1, 'Long/Short based on SI',           'In progress', 'US equities',   0.70, 3, '2026-10-05'),  -- 5
  (2, 'Overnight drift in ES',            'Validated',   'Index futures', 0.90, 4, '2026-02-10'),  -- 6
  (2, 'Crypto funding-rate carry',        'Rejected',    'Crypto',        0.60, 2, '2026-05-12'),  -- 7
  (2, 'VIX term-structure carry',         'In progress', 'Volatility',    1.00, 4, '2026-07-01'),  -- 8
  (3, 'Sector momentum rotation',         'Validated',   'US equities',   0.75, 5, '2026-01-20'),  -- 9
  (3, 'Post-earnings drift small caps',   'Untested',    'US equities',   NULL, 3, '2026-11-18');  -- 10

-- 3. Datasets
INSERT INTO datasets (name, provider, frequency, coverage_start, coverage_end) VALUES
  ('US equities daily OHLCV',   'Alpha Vantage', 'daily',    '2000-01-01', '2026-12-01'),  -- 1
  ('US equities minute bars',   'QuantConnect',  'minute',   '2010-01-01', '2026-12-01'),  -- 2
  ('CME futures minute bars',   'QuantConnect',  'minute',   '2009-01-01', '2026-12-01'),  -- 3
  ('Short interest (biweekly)', 'FINRA',         'biweekly', '2012-01-01', '2026-11-15'),  -- 4
  ('VIX futures settlements',   'CBOE',          'daily',    '2006-01-01', '2026-12-01'),  -- 5
  ('Crypto perp funding rates', 'Binance',       'hourly',   '2020-01-01', '2026-12-01'),  -- 6
  ('Earnings announcements',    'Alpha Vantage', 'event',    '2005-01-01', '2026-12-01');  -- 7

-- 4. Which datasets each idea uses
INSERT INTO idea_datasets (idea_id, dataset_id) VALUES
  (1, 1), (1, 2),
  (2, 3),
  (3, 3),
  (4, 1), (4, 7),
  (5, 1), (5, 4),
  (6, 3),
  (7, 6),
  (8, 5),
  (9, 1),
  (10, 1), (10, 7);

-- 5. Code links: one GitHub repo per idea, plus QuantConnect projects for some
INSERT INTO code_links (idea_id, link_type, url, label)
SELECT idea_id, 'github',
       'https://github.com/jezzrezz/research/tree/main/idea-' || idea_id,
       'Research code'
FROM ideas;

INSERT INTO code_links (idea_id, link_type, url, label) VALUES
  (1, 'quantconnect', 'https://www.quantconnect.com/project/1000001', 'QC live project'),
  (2, 'quantconnect', 'https://www.quantconnect.com/project/1000002', 'QC live project'),
  (3, 'quantconnect', 'https://www.quantconnect.com/project/1000003', 'QC backtest'),
  (8, 'notebook',     'https://github.com/jezzrezz/research/blob/main/vix_carry.ipynb', 'Exploration notebook');

-- 6. Backtest runs: 4 per idea (except the untested one), generated with fixed randomness
--    run 1 = first in-sample test, run 2 = parameter optimization batch (many trials),
--    run 3 = in-sample re-test, run 4 = out-of-sample check
SELECT setseed(0.42);   -- same "random" numbers every time the seed runs

INSERT INTO backtest_runs
  (idea_id, code_link_id, commit_sha, run_name, period_start, period_end, is_out_of_sample,
   net_sharpe, max_drawdown_pct, annual_turnover, num_trials, trial_sharpe_std, run_at)
SELECT
  i.idea_id,
  (SELECT MIN(link_id) FROM code_links c WHERE c.idea_id = i.idea_id),
  substr(md5(random()::text), 1, 7),
  CASE n WHEN 1 THEN 'Baseline' WHEN 2 THEN 'Parameter sweep' WHEN 3 THEN 'Tuned re-test' ELSE 'Out-of-sample' END,
  CASE WHEN n = 4 THEN DATE '2024-01-01' ELSE DATE '2015-01-01' END,
  CASE WHEN n = 4 THEN DATE '2026-06-30' ELSE DATE '2023-12-31' END,
  n = 4,
  round((COALESCE(i.expected_sharpe, 0.5) * (CASE WHEN n = 4 THEN 0.6 ELSE 1.0 END)
         + (random() - 0.5) * 0.6)::numeric, 3),
  round((5 + random() * 25)::numeric, 2),
  round((2 + random() * 40)::numeric, 2),
  CASE WHEN n = 2 THEN 50 + floor(random() * 250)::int ELSE 1 END,
  CASE WHEN n = 2 THEN round((0.3 + random() * 0.4)::numeric, 3) END,
  i.created_at + (n * 14) * INTERVAL '1 day' + (random() * 10) * INTERVAL '1 day'
FROM ideas i
CROSS JOIN generate_series(1, 4) AS n
WHERE i.status <> 'Untested';

-- 7. Decision log (matches each idea's current status)
INSERT INTO decisions (idea_id, researcher_id, decision, rationale, decided_at) VALUES
  (1, 1, 'Advance', 'Out-of-sample Sharpe held up after costs; moving to paper trading.',  '2026-04-20'),
  (1, 1, 'Deploy',  'Paper trading matched the backtest for 6 weeks.',                     '2026-06-01'),
  (2, 1, 'Deploy',  'Bias signal survived the 2024-2026 out-of-sample period.',            '2026-07-10'),
  (3, 1, 'Advance', 'Time-of-day constraint cut drawdown without hurting Sharpe.',         '2026-08-15'),
  (6, 2, 'Advance', 'Effect is stable across subperiods; needs a cost stress test.',       '2026-04-01'),
  (7, 2, 'Reject',  'Edge disappears after exchange fees and funding-rate regime shift.',  '2026-07-02'),
  (9, 3, 'Advance', 'Robust to lookback choice; low turnover.',                            '2026-03-15');