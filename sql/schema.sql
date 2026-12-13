-- Master Alpha Search: relational schema (PostgreSQL / Neon)
-- Safe to re-run: drops the tables (children first), then recreates them.
-- WARNING: re-running deletes all SQL data.

DROP TABLE IF EXISTS decisions, backtest_runs, code_links, idea_datasets, datasets, ideas, researchers;

-- People who own ideas and make decisions
CREATE TABLE researchers (
  researcher_id  INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name           TEXT NOT NULL,
  email          TEXT NOT NULL UNIQUE
);

-- One row per research idea / algorithm
CREATE TABLE ideas (
  idea_id          INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  owner_id         INT NOT NULL REFERENCES researchers(researcher_id),
  title            TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'Untested'
                   CHECK (status IN ('Untested', 'In progress', 'Validated', 'Rejected', 'Deployed')),
  asset_class      TEXT,
  expected_sharpe  NUMERIC(5,2),
  data_quality     INT CHECK (data_quality BETWEEN 1 AND 5),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Data sources (Alpha Vantage, QuantConnect, etc.)
CREATE TABLE datasets (
  dataset_id      INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name            TEXT NOT NULL UNIQUE,
  provider        TEXT NOT NULL,
  frequency       TEXT NOT NULL,
  coverage_start  DATE,
  coverage_end    DATE,
  CHECK (coverage_end >= coverage_start)
);

-- Many-to-many: which datasets each idea uses
CREATE TABLE idea_datasets (
  idea_id     INT REFERENCES ideas(idea_id) ON DELETE CASCADE,
  dataset_id  INT REFERENCES datasets(dataset_id) ON DELETE RESTRICT,
  PRIMARY KEY (idea_id, dataset_id)
);

-- GitHub repos, QuantConnect projects, notebooks
CREATE TABLE code_links (
  link_id    INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  idea_id    INT NOT NULL REFERENCES ideas(idea_id) ON DELETE CASCADE,
  link_type  TEXT NOT NULL CHECK (link_type IN ('github', 'quantconnect', 'notebook', 'other')),
  url        TEXT NOT NULL,
  label      TEXT,
  added_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Each backtest or optimization batch; num_trials feeds multiple-testing correction
CREATE TABLE backtest_runs (
  run_id            INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  idea_id           INT NOT NULL REFERENCES ideas(idea_id) ON DELETE CASCADE,
  code_link_id      INT REFERENCES code_links(link_id) ON DELETE SET NULL,
  commit_sha        TEXT,
  run_name          TEXT NOT NULL,
  period_start      DATE NOT NULL,
  period_end        DATE NOT NULL,
  is_out_of_sample  BOOLEAN NOT NULL DEFAULT false,
  net_sharpe        NUMERIC(6,3),
  max_drawdown_pct  NUMERIC(6,2) CHECK (max_drawdown_pct BETWEEN 0 AND 100),
  annual_turnover   NUMERIC(8,2) CHECK (annual_turnover >= 0),
  num_trials        INT NOT NULL DEFAULT 1 CHECK (num_trials >= 1),
  trial_sharpe_std  NUMERIC(6,3) CHECK (trial_sharpe_std >= 0),
  run_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (period_end > period_start)
);

-- Decision log: why an idea advanced, got rejected, or was deployed
CREATE TABLE decisions (
  decision_id    INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  idea_id        INT NOT NULL REFERENCES ideas(idea_id) ON DELETE CASCADE,
  researcher_id  INT NOT NULL REFERENCES researchers(researcher_id),
  decision       TEXT NOT NULL CHECK (decision IN ('Advance', 'Reject', 'Deploy', 'Retire', 'Revisit')),
  rationale      TEXT NOT NULL,
  decided_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);