-- Minutes: run logs, write log, workspaces, eval results. Safe to run more than once.

create table if not exists workspaces (
  id              text primary key,          -- Notion workspace id
  name            text not null default '',
  bot_id          text not null default '',
  token_enc       text not null,             -- OAuth access token, AES-256-GCM, key from MINUTES_SECRET
  refresh_enc     text,                      -- OAuth refresh token, same encryption
  created_at      timestamptz not null default now(),
  last_seen_at    timestamptz not null default now()
);

create table if not exists runs (
  id              uuid primary key default gen_random_uuid(),
  workspace_id    text,                      -- null for eval runs on the sandbox
  source          text not null check (source in ('app', 'demo', 'eval')),
  note_page_id    text not null,
  data_source_id  text not null,
  model           text not null,
  effort          text not null,
  input_tokens    integer not null default 0,
  output_tokens   integer not null default 0,
  cache_read      integer not null default 0,
  cache_write     integer not null default 0,
  cost_usd        numeric(10, 6) not null default 0,
  model_ms        integer not null default 0,
  total_ms        integer not null default 0,
  proposed        integer not null default 0,
  flagged         integer not null default 0,
  already_tracked integer not null default 0,
  error           text,
  -- The proposal holds task titles and short quotes from the note. Cleared after 30 days
  -- (purge_old_content) and on delete-my-data; the numbers above are kept.
  proposal        jsonb,
  eval_label      text,                      -- e.g. final-2026-12-12
  eval_case       text,
  eval_run        integer,
  created_at      timestamptz not null default now()
);
create index if not exists runs_workspace on runs (workspace_id, created_at desc);
create index if not exists runs_eval on runs (eval_label, eval_case, eval_run);

create table if not exists writes (
  workspace_id    text not null,             -- 'sandbox' for eval runs
  key             text not null,
  run_id          uuid references runs (id) on delete set null,
  notion_page_id  text not null,
  url             text not null default '',
  created_at      timestamptz not null default now(),
  primary key (workspace_id, key)
);

create table if not exists eval_results (
  eval_label      text not null,
  case_id         text not null,
  tier            text not null,
  run_no          integer not null,
  passed          boolean not null,
  critical        boolean not null default false,
  failed_checks   text[] not null default '{}',
  latency_ms      integer,
  cost_usd        numeric(10, 6),
  primary key (eval_label, case_id, run_no)
);

-- Per-workspace rate limit for the public app.
create table if not exists rate_events (
  bucket          text not null,             -- workspace id or demo client hash
  at              timestamptz not null default now()
);
create index if not exists rate_events_bucket on rate_events (bucket, at desc);
