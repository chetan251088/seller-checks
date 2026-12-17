create table if not exists events (
  id bigint generated always as identity primary key,
  tool text not null check (tool in ('eu-landed-cost', 'nordic-marketplace-profit', 'nordic-returns-desk')),
  event_type text not null check (event_type in ('page_view', 'calculator_run', 'tier_click')),
  tier text,
  lang text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  referrer text,
  session_id text,
  created_at timestamptz not null default now()
);

create index if not exists events_tool_created_idx on events (tool, created_at desc);
create index if not exists events_created_idx on events (created_at desc);

create table if not exists waitlist (
  id bigint generated always as identity primary key,
  tool text not null check (tool in ('eu-landed-cost', 'nordic-marketplace-profit', 'nordic-returns-desk')),
  email text not null,
  selected_tier text,
  lang text,
  utm_source text,
  summary_json text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tool, email)
);

create index if not exists waitlist_updated_idx on waitlist (updated_at desc);

create table if not exists admin_sessions (
  id text primary key,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create index if not exists admin_sessions_expires_idx on admin_sessions (expires_at);
