-- Allow colorless decks (colors = '{}') on an existing public.decks table.
-- Run once in the Supabase SQL editor. Safe to re-run.
-- Fresh installs do not need it: create-decks-table.sql already includes these changes.

begin;

alter table public.decks
  drop constraint if exists decks_colors_check;

alter table public.decks
  add constraint decks_colors_check check (
    cardinality(colors) between 0 and 5
    and colors <@ array['W', 'U', 'B', 'R', 'G']::text[]
    and cardinality(colors) = (
      (case when 'W' = any(colors) then 1 else 0 end) +
      (case when 'U' = any(colors) then 1 else 0 end) +
      (case when 'B' = any(colors) then 1 else 0 end) +
      (case when 'R' = any(colors) then 1 else 0 end) +
      (case when 'G' = any(colors) then 1 else 0 end)
    )
  );

-- Same function as before, except that a color filter now excludes colorless decks
-- (an empty array is otherwise "contained" in any selection). Grants are preserved.
create or replace function public.get_decks_page(
  p_format text default null,
  p_name text default '',
  p_author text default '',
  p_card text default '',
  p_colors text[] default array[]::text[],
  p_exact_colors boolean default false,
  p_before timestamptz default now(),
  p_offset integer default 0,
  p_limit integer default 11
)
returns table (
  id uuid,
  name text,
  author text,
  format text,
  colors text[],
  wins integer,
  losses integer,
  win_rate_pct numeric,
  last_played_at timestamptz
)
language sql
stable
security invoker
set search_path = public
as $function$
  with normalized_filters as (
    select
      nullif(lower(btrim(coalesce(p_format, ''))), '') as filter_format,
      btrim(coalesce(p_name, '')) as name_term,
      btrim(coalesce(p_author, '')) as author_term,
      btrim(coalesce(p_card, '')) as card_term,
      array(
        select distinct upper(color)
        from unnest(coalesce(p_colors, array[]::text[])) as selected(color)
        where upper(color) in ('W', 'U', 'B', 'R', 'G')
        order by upper(color)
      ) as selected_colors
  ),
  escaped_filters as (
    select
      *,
      '%' || replace(replace(replace(name_term, '\', '\\'), '%', '\%'), '_', '\_') || '%' as name_pattern,
      '%' || replace(replace(replace(author_term, '\', '\\'), '%', '\%'), '_', '\_') || '%' as author_pattern,
      '%' || replace(replace(replace(card_term, '\', '\\'), '%', '\%'), '_', '\_') || '%' as card_pattern
    from normalized_filters
  )
  select
    deck.id,
    deck.name,
    deck.author,
    deck.format,
    deck.colors,
    deck.wins,
    deck.losses,
    deck.win_rate_pct,
    deck.last_played_at
  from public.decks as deck
  cross join escaped_filters as filters
  where
    deck.last_played_at <= coalesce(p_before, now())
    and (filters.filter_format is null or deck.format = filters.filter_format)
    and (filters.name_term = '' or deck.name ilike filters.name_pattern escape '\')
    and (filters.author_term = '' or deck.author ilike filters.author_pattern escape '\')
    and (
      filters.card_term = ''
      or exists (
        select 1
        from (
          select item
          from jsonb_array_elements(deck.cards -> 'mainboard') as cards(item)
          union all
          select item
          from jsonb_array_elements(deck.cards -> 'sideboard') as cards(item)
          union all
          select item
          from jsonb_array_elements(deck.cards -> 'companion') as cards(item)
        ) as deck_cards
        where coalesce(deck_cards.item ->> 'name', '')
          ilike filters.card_pattern escape '\'
      )
    )
    and (
      cardinality(filters.selected_colors) = 0
      or (
        cardinality(deck.colors) > 0
        and deck.colors <@ filters.selected_colors
        and (
          not coalesce(p_exact_colors, false)
          or deck.colors @> filters.selected_colors
        )
      )
    )
  order by deck.last_played_at desc, deck.id desc
  offset greatest(coalesce(p_offset, 0), 0)
  limit least(greatest(coalesce(p_limit, 11), 1), 21);
$function$;

commit;
