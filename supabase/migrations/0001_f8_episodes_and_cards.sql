-- 8FATES Sprint 1 — schema migration
-- Co-exists with MyReply tables in project qlttwkntbfwwvejwcfqp.
-- All 8FATES tables prefixed `f8_` to keep namespaces clean.

-- Episodes
create table if not exists f8_episodes (
  id text primary key,
  episode_number integer default 1,
  season_number integer default 1,
  title text not null,
  subtitle text,
  setting text,
  year text,
  themes text[] default '{}',
  beats jsonb not null default '[]'::jsonb,
  ending_types jsonb not null default '[]'::jsonb,
  cover_image_url text,
  cover_gradient text,
  lore_graph_id text,
  release_date date,
  status text default 'draft',
  active boolean default false,
  created_at timestamptz default now()
);

-- Game sessions
create table if not exists f8_game_sessions (
  id uuid primary key default gen_random_uuid(),
  episode_id text references f8_episodes(id),
  current_world text default 'явь',
  current_beat_id integer default 1,
  traits jsonb not null,
  choice_history jsonb not null default '[]',
  tags text[] default '{}',
  collected_cards jsonb default '[]',
  ending_type text,
  ending_data jsonb,
  run_status text default 'active',
  dream_deaths integer default 0,
  started_at timestamptz default now(),
  ended_at timestamptz,
  fingerprint text
);

create index if not exists idx_f8_sessions_episode on f8_game_sessions(episode_id);
create index if not exists idx_f8_sessions_date on f8_game_sessions(started_at);
create index if not exists idx_f8_sessions_status on f8_game_sessions(run_status);

-- Collected cards
create table if not exists f8_collected_cards (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references f8_game_sessions(id) on delete cascade,
  episode_id text references f8_episodes(id),
  card_type text not null check (card_type in ('npc','place','artifact','ritual','memory')),
  card_id text not null,
  collected_at timestamptz default now()
);

create index if not exists idx_f8_cards_session on f8_collected_cards(session_id);
create index if not exists idx_f8_cards_episode on f8_collected_cards(episode_id);

-- Dream rooms (shipped empty; populated by Sprint 3+)
create table if not exists f8_dream_rooms (
  id uuid primary key default gen_random_uuid(),
  episode_id text references f8_episodes(id),
  beat_id integer not null,
  scheduled_at timestamptz not null,
  max_participants integer default 50,
  participants jsonb default '[]',
  created_at timestamptz default now()
);

create index if not exists idx_f8_rooms_episode on f8_dream_rooms(episode_id);
create index if not exists idx_f8_rooms_time on f8_dream_rooms(scheduled_at);

-- AI usage tracking
create table if not exists f8_ai_usage (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references f8_game_sessions(id) on delete set null,
  endpoint text not null,
  model text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  cache_creation_tokens integer not null default 0,
  cache_read_tokens integer not null default 0,
  cost_usd numeric(10, 6) not null default 0,
  created_at timestamptz default now()
);

create index if not exists idx_f8_usage_session on f8_ai_usage(session_id);
create index if not exists idx_f8_usage_created on f8_ai_usage(created_at);

-- Daily aggregate stats (read-only public)
create table if not exists f8_daily_stats (
  id uuid primary key default gen_random_uuid(),
  episode_id text references f8_episodes(id),
  date date not null,
  total_players integer default 0,
  total_completed integer default 0,
  total_died integer default 0,
  ending_distribution jsonb not null default '[]',
  updated_at timestamptz default now(),
  unique(episode_id, date)
);

-- Newspapers (Living World — Sprint 3+)
create table if not exists f8_newspapers (
  id uuid primary key default gen_random_uuid(),
  episode_id text references f8_episodes(id),
  day_number integer not null,
  headline text not null,
  content text not null,
  published_at timestamptz default now(),
  unique(episode_id, day_number)
);

-- RLS
alter table f8_episodes enable row level security;
alter table f8_game_sessions enable row level security;
alter table f8_collected_cards enable row level security;
alter table f8_dream_rooms enable row level security;
alter table f8_ai_usage enable row level security;
alter table f8_daily_stats enable row level security;
alter table f8_newspapers enable row level security;

-- Public read for content tables
create policy "f8 episodes readable" on f8_episodes for select using (true);
create policy "f8 sessions readable" on f8_game_sessions for select using (true);
create policy "f8 sessions insertable" on f8_game_sessions for insert with check (true);
create policy "f8 cards readable" on f8_collected_cards for select using (true);
create policy "f8 cards insertable" on f8_collected_cards for insert with check (true);
create policy "f8 dream rooms readable" on f8_dream_rooms for select using (true);
create policy "f8 daily stats readable" on f8_daily_stats for select using (true);
create policy "f8 newspapers readable" on f8_newspapers for select using (true);
-- AI usage: no public read (internal cost tracking)
create policy "f8 ai usage internal" on f8_ai_usage for select using (false);
