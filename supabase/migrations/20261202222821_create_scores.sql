create table public.scores (
  id uuid primary key, -- lo crea el navegador: uno por partida terminada
  game_id text not null references public.games (id),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  score integer not null check (score > 0),
  created_at timestamptz not null default now()
);

create index scores_best_idx on public.scores (game_id, user_id, score desc, created_at);
create index scores_user_idx on public.scores (user_id, created_at desc);

alter table public.scores enable row level security;

revoke all on public.scores from anon, authenticated;
grant select on public.scores to anon, authenticated;
grant insert (id, game_id, score) on public.scores to authenticated;

create policy "scores_select_public" on public.scores
  for select to anon, authenticated using (true);
create policy "scores_insert_own" on public.scores
  for insert to authenticated with check (user_id = (select auth.uid()));

create function public.check_score()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  limit_score integer;
begin
  select g.max_score into limit_score
  from public.games g
  where g.id = new.game_id and g.scores_enabled;

  if not found then raise exception 'SCORES_CLOSED'; end if;
  if new.score > limit_score then raise exception 'SCORE_TOO_HIGH'; end if;

  -- Los envíos del mismo jugador pasan de uno en uno.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  if exists (
    select 1 from public.scores s
    where s.user_id = new.user_id
      and s.created_at > now() - interval '10 seconds'
  ) then
    raise exception 'SCORE_COOLDOWN';
  end if;

  return new;
end;
$$;

revoke execute on function public.check_score() from public, anon, authenticated;

create trigger check_score_before_insert
  before insert on public.scores
  for each row execute function public.check_score();

create view public.leaderboard with (security_invoker = true) as
select
  b.game_id, b.user_id, p.username, b.score, b.created_at,
  row_number() over (
    partition by b.game_id order by b.score desc, b.created_at, b.id
  ) as rank
from (
  select distinct on (game_id, user_id) id, game_id, user_id, score, created_at
  from public.scores
  order by game_id, user_id, score desc, created_at, id
) b
join public.profiles p on p.id = b.user_id;

create view public.game_stats with (security_invoker = true) as
select game_id, max(score) as best, count(*) as total
from public.scores
group by game_id;

revoke all on public.leaderboard, public.game_stats from anon, authenticated;
grant select on public.leaderboard, public.game_stats to anon, authenticated;
