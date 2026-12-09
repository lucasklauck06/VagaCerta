-- 003_favorites.sql — favoritos por usuário (RF10, RF11).
-- Rodar no SQL Editor do Supabase DEPOIS de 001_parkings.sql. Pode ser rodado de novo sem erro.

create table if not exists favorites (
  user_id    text not null, -- id do usuário no Clerk (user_...)
  parking_id uuid not null references parkings (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, parking_id) -- impede favorito duplicado
);
create index if not exists favorites_user_id_idx on favorites (user_id);

-- RLS ativada SEM nenhuma política: a chave anon/publishable do app não lê nem escreve nada.
-- O backend usa a chave secreta (ignora RLS) e filtra sempre por req.userId (ver routes/favorites.js).
alter table favorites enable row level security;

-- Favoritos do usuário no mesmo formato de nearby_parkings, com distância opcional.
create or replace function favorite_parkings(
  p_user_id text,
  p_lat double precision default null,
  p_lng double precision default null
)
returns table (
  id uuid, name text, address text, lat double precision, lng double precision,
  distance_m double precision, price_per_hour numeric, total_spots int, free_spots int, image_path text
)
language sql stable
set search_path = public, extensions
as $$
  select p.id, p.name, p.address, st_y(p.location::geometry), st_x(p.location::geometry),
         case when p_lat is null or p_lng is null then null
              else st_distance(p.location, st_setsrid(st_makepoint(p_lng, p_lat), 4326)::geography) end,
         p.price_per_hour, p.total_spots, p.free_spots, p.image_path
  from favorites f
  join parkings p on p.id = f.parking_id
  where f.user_id = p_user_id
  order by f.created_at desc;
$$;

-- Só o backend (chave secreta) chama a função; ela recebe o user_id como argumento.
revoke execute on function favorite_parkings(text, double precision, double precision) from public, anon, authenticated;
