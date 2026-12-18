-- =====================================================================
--  Calendario de adviento de Valia · instalación completa en Supabase
--  1) Authentication > Users > Add user (con "Auto Confirm User"): las dos cuentas.
--  2) Reemplazar __CORREO_JESUS__ y __CORREO_VALIA__ por sus correos.
--     Este repositorio es público: guarda la versión con correos en privado/.
--  3) SQL Editor: pegar el archivo completo y ejecutar.
--  Se puede volver a ejecutar: no borra progreso, cupones ni preguntas.
-- =====================================================================

do $$
begin
  if (select count(*) from auth.users
      where email in (lower('__CORREO_JESUS__'), lower('__CORREO_VALIA__'))) < 2 then
    raise exception 'Falta crear en Authentication > Users alguna de estas cuentas: __CORREO_JESUS__ y __CORREO_VALIA__';
  end if;
end $$;

create extension if not exists pgcrypto with schema extensions;
create schema if not exists privado;

-- ---------------------------------------------------------------- tablas
create table if not exists public.perfiles (
  id       uuid primary key references auth.users (id) on delete cascade,
  usuario  text not null unique,
  nombre   text not null,
  rol      text not null check (rol in ('admin', 'jugadora')),
  activo   boolean not null default true,
  permisos jsonb not null default '{"calendario":true,"jugar":true,"fotos":true,"cupones":true}'
);

create table if not exists public.ajustes (
  id        int primary key default 1 check (id = 1),
  titulo    text not null default 'Para Valia',
  subtitulo text not null default 'Un cajoncito por día. Gana el juego y mira qué recuerdo guarda.',
  titulo_extra text not null default 'La historia sigue',
  texto_extra  text not null default 'Navidad no era el final. Quedan seis cajoncitos más, hasta el último día del año.',
  de        text not null default 'Jesus',
  para      text not null default 'Valia',
  whatsapp  text not null default '',
  anio      int  not null default 2026 check (anio between 2024 and 2100)
);

create table if not exists public.dias (
  dia            int primary key check (dia between 1 and 31),
  juego          text not null,
  config         jsonb not null default '{}',
  estado         text not null default 'auto' check (estado in ('auto', 'abierto', 'cerrado')),
  foto           text,
  foco           int  not null default 45 check (foco between 0 and 100),
  foto_titulo    text not null default '',
  foto_mensaje   text not null default '',
  cancion_titulo text not null default '',
  cancion_url    text not null default ''
);
-- Fecha de apertura elegida por Jesus. Vacía: el día que le toca.
alter table public.dias add column if not exists abre_el date;

create table if not exists public.preguntas (
  id          bigint generated always as identity primary key,
  tema        text not null default 'Carolina Herrera',
  texto       text not null,
  opciones    text[] not null check (array_length(opciones, 1) between 2 and 6),
  correcta    int not null,
  explicacion text not null default '',
  activa      boolean not null default true,
  check (correcta >= 0 and correcta < array_length(opciones, 1))
);

create table if not exists public.cupones (
  id      bigint generated always as identity primary key,
  emoji   text not null default '🎁',
  titulo  text not null,
  detalle text not null default '',
  activo  boolean not null default true
);

create table if not exists public.progreso (
  usuario       uuid not null references public.perfiles (id) on delete cascade,
  dia           int  not null references public.dias (dia),
  completado_en timestamptz not null default now(),
  primary key (usuario, dia)
);

-- Guarda una copia del texto del cupón: editar o borrar un cupón no cambia los ya ganados.
create table if not exists public.ofertas (
  folio        bigint generated always as identity unique,
  usuario      uuid not null references public.perfiles (id) on delete cascade,
  dia          int  not null references public.dias (dia),
  opciones     jsonb not null,
  elegido      int,
  elegido_en   timestamptz,
  canjeado_en  timestamptz,
  primary key (usuario, dia)
);

create table if not exists privado.intentos (
  usuario text primary key,
  fallos  int not null default 0,
  desde   timestamptz not null default now()
);
alter table privado.intentos enable row level security; -- sin políticas: solo la usa correo_para_entrar

-- ------------------------------------------------------------ funciones internas
create or replace function privado.es_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.perfiles where id = auth.uid() and rol = 'admin' and activo);
$$;

create or replace function privado.puede(p_permiso text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.perfiles
    where id = auth.uid() and activo
      and (rol = 'admin' or coalesce((permisos ->> p_permiso)::boolean, false)));
$$;

create or replace function privado.hoy() returns date
language sql stable set search_path = '' as $$
  select (now() at time zone 'America/Lima')::date;
$$;

create or replace function privado.fecha(p_dia int) returns date
language sql stable security definer set search_path = '' as $$
  select make_date((select anio from public.ajustes where id = 1), 12, p_dia);
$$;

-- Fechas con cupón, elegidas por Jesus: viernes, el 14, el 16, el 31 y, desde el 21, lunes y martes.
-- Los días después del 25 solo se ven al ganarlo. La misma lista está en src/fechas.ts.
drop function if exists privado.es_viernes(int);
create or replace function privado.trae_cupon(p_dia int) returns boolean
language sql immutable set search_path = '' as $$
  select p_dia in (4, 11, 14, 16, 18, 21, 22, 25, 28, 29, 31);
$$;

create or replace function privado.tiene_extra(p_usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.progreso where usuario = p_usuario and dia = 25);
$$;

-- Desde cuándo se abre un día automático.
create or replace function privado.fecha_apertura(p_dia int) returns date
language sql stable security definer set search_path = '' as $$
  select coalesce((select abre_el from public.dias where dia = p_dia), privado.fecha(p_dia));
$$;

-- Regla única de apertura: la fecha la pone el servidor, en hora de Lima.
create or replace function privado.dia_abierto(p_dia int, p_usuario uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when d.estado = 'cerrado' then false
    when d.dia > 25 and not privado.tiene_extra(p_usuario) then false
    when d.estado = 'abierto' then true
    else privado.hoy() >= privado.fecha_apertura(d.dia)
  end
  from public.dias d where d.dia = p_dia;
$$;

create or replace function privado.foto_visible(p_nombre text) returns boolean
language sql stable security definer set search_path = '' as $$
  select privado.puede('fotos') and exists (
    select 1 from public.dias d
    join public.progreso p on p.dia = d.dia and p.usuario = auth.uid()
    where d.foto in (p_nombre, replace(p_nombre, '_mini.jpg', '.jpg')));
$$;

create or replace function privado.exigir_dia(p_dia int) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
  if not privado.puede('jugar') then
    raise exception 'No tienes permiso para jugar';
  end if;
  if not privado.es_admin() and not coalesce(privado.dia_abierto(p_dia, auth.uid()), false) then
    raise exception 'Ese día todavía está cerrado';
  end if;
end $$;

-- Sortea hasta tres opciones y se elige una. Prefiere cupones que todavía no eligió. Si una oferta
-- sin elegir tiene menos de tres, la completa sin cambiar las que ya se vieron.
create or replace function privado.asegurar_oferta(p_dia int) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_oferta public.ofertas;
  v_tiene  jsonb;
  v_nuevas jsonb;
begin
  if not privado.trae_cupon(p_dia) or not privado.puede('cupones') then return; end if;
  if not exists (select 1 from public.progreso where usuario = auth.uid() and dia = p_dia) then return; end if;
  select * into v_oferta from public.ofertas where usuario = auth.uid() and dia = p_dia;
  v_tiene := coalesce(v_oferta.opciones, '[]'::jsonb);
  if v_oferta.elegido is not null or jsonb_array_length(v_tiene) >= 3 then return; end if;

  select jsonb_agg(jsonb_build_object('id', t.id, 'emoji', t.emoji, 'titulo', t.titulo, 'detalle', t.detalle))
    into v_nuevas
  from (
    select c.* from public.cupones c
    where c.activo
      and not exists (select 1 from jsonb_array_elements(v_tiene) x where (x ->> 'id')::bigint = c.id)
    order by exists (
      select 1 from public.ofertas o
      where o.usuario = auth.uid() and o.elegido is not null
        and (o.opciones -> o.elegido ->> 'id')::bigint = c.id), random()
    limit 3 - jsonb_array_length(v_tiene)) t;

  if v_nuevas is null then return; end if;
  insert into public.ofertas as o (usuario, dia, opciones) values (auth.uid(), p_dia, v_tiene || v_nuevas)
  on conflict (usuario, dia) do update set opciones = excluded.opciones
    where o.elegido is null and o.opciones = v_tiene; -- dos aperturas a la vez no suman de más
end $$;

-- ------------------------------------------------------------ entrar con el nombre de usuario
-- Cambia usuario + contraseña por el correo de la cuenta. Solo responde si la contraseña es
-- correcta: así nadie puede averiguar los correos. Tras 15 fallos hay que esperar 10 minutos.
create or replace function public.correo_para_entrar(p_usuario text, p_clave text) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_usuario text := lower(trim(p_usuario));
  v_fallos  int;
  v_correo  text;
begin
  if not exists (select 1 from public.perfiles where usuario = v_usuario) then
    perform pg_sleep(0.2);
    return null;
  end if;

  insert into privado.intentos as i (usuario) values (v_usuario)
  on conflict (usuario) do update set
    fallos = case when i.desde < now() - interval '10 minutes' then 0 else i.fallos end,
    desde  = case when i.desde < now() - interval '10 minutes' then now() else i.desde end
  returning fallos into v_fallos;
  if v_fallos >= 15 then raise exception 'Demasiados intentos. Espera 10 minutos.'; end if;

  select u.email into v_correo
  from public.perfiles p join auth.users u on u.id = p.id
  where p.usuario = v_usuario and u.encrypted_password = extensions.crypt(p_clave, u.encrypted_password);

  update privado.intentos set fallos = case when v_correo is null then fallos + 1 else 0 end where usuario = v_usuario;
  return v_correo;
end $$;

-- ------------------------------------------------------------ funciones de la app
-- p_usuario solo lo puede usar el admin, para ver el calendario tal como lo ve otra cuenta.
create or replace function public.calendario(p_usuario uuid default null) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_yo    public.perfiles;
  v_quien uuid := auth.uid();
  v_todo  boolean;
  v_extra boolean;
begin
  select * into v_yo from public.perfiles where id = auth.uid() and activo;
  if v_yo.id is null then raise exception 'Cuenta sin acceso'; end if;
  if p_usuario is not null and v_yo.rol = 'admin' then v_quien := p_usuario; end if;
  v_todo  := v_yo.rol = 'admin' and v_quien = auth.uid();
  v_extra := v_todo or privado.tiene_extra(v_quien);

  return jsonb_build_object(
    'ahora', now(),
    'perfil', to_jsonb(v_yo),
    'ajustes', (select to_jsonb(a) from public.ajustes a where id = 1),
    'extra', v_extra,
    'dias', case when not privado.puede('calendario') then '[]'::jsonb else (
      select jsonb_agg(jsonb_build_object(
        'dia', d.dia,
        'fecha', privado.fecha(d.dia),
        'abre', case when d.estado <> 'cerrado' then privado.fecha_apertura(d.dia)::timestamp at time zone 'America/Lima' end,
        'hoy', privado.fecha(d.dia) = privado.hoy(),
        'cupon', privado.trae_cupon(d.dia),
        'abierto', v_todo or privado.dia_abierto(d.dia, v_quien),
        'completado', p.dia is not null,
        'foto', case when p.dia is not null and privado.puede('fotos') then d.foto end,
        'foco', d.foco,
        'foto_titulo', case when p.dia is not null and privado.puede('fotos') then d.foto_titulo end
      ) order by d.dia)
      from public.dias d
      left join public.progreso p on p.dia = d.dia and p.usuario = v_quien
      where d.dia <= 25 or v_extra) end);
end $$;

create or replace function public.jugar(p_dia int) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  perform privado.exigir_dia(p_dia);
  return (
    select jsonb_build_object(
      'dia', d.dia, 'juego', d.juego, 'config', d.config,
      'cancion_titulo', d.cancion_titulo, 'cancion_url', d.cancion_url,
      'preguntas', case when d.juego = 'trivia' then (
        select coalesce(jsonb_agg(to_jsonb(q) order by q.id), '[]'::jsonb)
        from public.preguntas q
        where q.activa and (coalesce(d.config ->> 'tema', '') = '' or lower(q.tema) = lower(d.config ->> 'tema')))
        else '[]'::jsonb end)
    from public.dias d where d.dia = p_dia);
end $$;

create or replace function public.recompensa(p_dia int) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.puede('calendario') then raise exception 'Cuenta sin acceso'; end if;
  if not exists (select 1 from public.progreso where usuario = auth.uid() and dia = p_dia) then
    raise exception 'Primero gana el juego de este día';
  end if;
  perform privado.asegurar_oferta(p_dia);
  return (
    select jsonb_build_object(
      'dia', d.dia,
      'foto', case when privado.puede('fotos') then d.foto end,
      'foto_titulo', case when privado.puede('fotos') then d.foto_titulo else '' end,
      'foto_mensaje', case when privado.puede('fotos') then d.foto_mensaje else '' end,
      'cancion_titulo', d.cancion_titulo, 'cancion_url', d.cancion_url,
      'oferta', case when privado.puede('cupones') then (
        select to_jsonb(o) from public.ofertas o where o.usuario = auth.uid() and o.dia = p_dia) end)
    from public.dias d where d.dia = p_dia);
end $$;

create or replace function public.completar(p_dia int) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  perform privado.exigir_dia(p_dia);
  insert into public.progreso (usuario, dia) values (auth.uid(), p_dia) on conflict do nothing;
  return public.recompensa(p_dia);
end $$;

create or replace function public.mis_vales() returns jsonb
language sql stable security definer set search_path = '' as $$
  select case when privado.puede('cupones') then coalesce(
    (select jsonb_agg(to_jsonb(o) order by o.dia) from public.ofertas o where o.usuario = auth.uid()), '[]'::jsonb)
    else '[]'::jsonb end;
$$;

create or replace function public.elegir_cupon(p_dia int, p_opcion int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.ofertas;
begin
  if not privado.puede('cupones') then raise exception 'No tienes permiso para ver cupones'; end if;
  update public.ofertas set elegido = p_opcion, elegido_en = now()
   where usuario = auth.uid() and dia = p_dia and elegido is null
     and p_opcion >= 0 and p_opcion < jsonb_array_length(opciones)
  returning * into v;
  if v.dia is null then raise exception 'Ese cupón ya fue elegido'; end if;
  return to_jsonb(v);
end $$;

create or replace function public.canjear_cupon(p_dia int) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v public.ofertas;
begin
  if not privado.puede('cupones') then raise exception 'No tienes permiso para ver cupones'; end if;
  update public.ofertas set canjeado_en = coalesce(canjeado_en, now())
   where usuario = auth.uid() and dia = p_dia and elegido is not null
  returning * into v;
  if v.dia is null then raise exception 'Primero elige un cupón'; end if;
  return to_jsonb(v);
end $$;

create or replace function public.admin_cambiar_clave(p_usuario uuid, p_clave text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not privado.es_admin() then raise exception 'Solo Jesus puede hacer esto'; end if;
  if length(p_clave) < 5 then raise exception 'La contraseña necesita al menos 5 caracteres'; end if;
  update auth.users
     set encrypted_password = extensions.crypt(p_clave, extensions.gen_salt('bf', 10)), updated_at = now()
   where id = p_usuario and id in (select id from public.perfiles);
  if not found then raise exception 'Cuenta no encontrada'; end if;
end $$;

-- ------------------------------------------------------------ permisos
revoke all on public.perfiles, public.ajustes, public.dias, public.preguntas,
              public.cupones, public.progreso, public.ofertas from anon, authenticated;
grant select, insert, update, delete on public.perfiles, public.ajustes, public.dias, public.preguntas,
              public.cupones, public.progreso, public.ofertas to authenticated;

do $$
declare t text;
begin
  foreach t in array array['perfiles','ajustes','dias','preguntas','cupones','progreso','ofertas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists admin_todo on public.%I', t);
    execute format('create policy admin_todo on public.%I for all to authenticated using (privado.es_admin()) with check (privado.es_admin())', t);
  end loop;
end $$;
-- Valia no lee tablas directamente: todo le llega por las funciones de arriba,
-- así no puede espiar días futuros, respuestas ni cupones.

revoke execute on all functions in schema public from public, anon;
grant execute on function public.calendario(uuid), public.jugar(int), public.recompensa(int),
  public.completar(int), public.mis_vales(), public.elegir_cupon(int, int),
  public.canjear_cupon(int), public.admin_cambiar_clave(uuid, text) to authenticated;

-- La única función disponible sin haber entrado.
grant execute on function public.correo_para_entrar(text, text) to anon, authenticated;

revoke all on schema privado from public;
grant usage on schema privado to authenticated;
revoke execute on all functions in schema privado from public, anon, authenticated;
grant execute on function privado.es_admin(), privado.foto_visible(text) to authenticated;

-- ------------------------------------------------------------ fotos privadas
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists fotos_admin on storage.objects;
create policy fotos_admin on storage.objects for all to authenticated
  using (bucket_id = 'fotos' and privado.es_admin())
  with check (bucket_id = 'fotos' and privado.es_admin());

drop policy if exists fotos_ganadas on storage.objects;
create policy fotos_ganadas on storage.objects for select to authenticated
  using (bucket_id = 'fotos' and privado.foto_visible(name));

-- ------------------------------------------------------------ datos iniciales
insert into public.perfiles (id, usuario, nombre, rol)
select id, 'jesus', 'Jesus', 'admin' from auth.users where email = lower('__CORREO_JESUS__')
on conflict (id) do nothing;
insert into public.perfiles (id, usuario, nombre, rol)
select id, 'valia', 'Valia', 'jugadora' from auth.users where email = lower('__CORREO_VALIA__')
on conflict (id) do nothing;

insert into public.ajustes (id) values (1) on conflict do nothing;

insert into public.dias (dia, juego) values
  (1,'memoria'),(2,'trivia'),(3,'rompecabezas'),(4,'palabra'),(5,'sopa'),(6,'luces'),(7,'estrellas'),
  (8,'frascos'),(9,'anagrama'),(10,'simon'),(11,'deslizante'),(12,'intruso'),(13,'notas'),(14,'atrapa'),
  (15,'ahorcado'),(16,'laberinto'),(17,'cinta'),(18,'raspa'),(19,'diferencias'),(20,'fusion'),(21,'mariposa'),
  (22,'mensaje'),(23,'mezcla'),(24,'acrostico'),(25,'caja'),(26,'nonograma'),(27,'alinea'),(28,'torre'),
  (29,'espinas'),(30,'estela'),(31,'brindis')
on conflict do nothing;

insert into public.preguntas (texto, opciones, correcta, explicacion)
select * from (values
  ('¿En qué año lanzó Carolina Herrera su primer perfume homónimo?',
    array['1984','1988','1997','2007'], 1, 'El primer perfume de la firma fue el homónimo "Carolina Herrera".'),
  ('¿Qué fragancia se volvió famosa por su frasco en forma de zapato stiletto?',
    array['CH','212 VIP Rosé','Good Girl','Very Good Girl Elixir'], 2, 'Su silueta de tacón se convirtió en el sello de toda la familia.'),
  ('¿Qué notas destacan en el fondo de Good Girl original?',
    array['Pera, jengibre y cannabis','Haba tonka tostada y cacao','Bergamota y aldehídos','Oud Assafi y rosa búlgara'], 1, 'Contrastan con flores blancas como jazmín sambac y nardo.'),
  ('¿Qué objeto inspira el frasco de 212 Heroes?',
    array['Un micrófono','Una patineta','Un rayo','Un encendedor'], 1, 'Tiene estética urbana, en vidrio y cromo.'),
  ('¿Qué perfume masculino de la casa se identifica por su botella en forma de rayo?',
    array['212 Men','CH Men Privé','Bad Boy','212 VIP Black'], 2, 'Combina pimienta negra y blanca, cedro y haba tonka.'),
  ('¿Cómo se llama la línea privada de alta perfumería, pensada para usar sola o en capas?',
    array['Lucky Charms Collection','Herrera Confidential','CH África','212 Heroes Forever Young'], 1, 'Reúne composiciones de lujo y aceites que pueden mezclarse.'),
  ('¿En qué año se lanzó Good Girl, que en 2026 cumple diez años?',
    array['2014','2015','2016','2018'], 2, 'Debutó ese año y celebró su décimo aniversario en 2026.')
) v(texto, opciones, correcta, explicacion)
where not exists (select 1 from public.preguntas);

insert into public.cupones (emoji, titulo, detalle)
select * from (values
  ('🍷','Noche de vinos en casa','Botella que tú elijas, tablita de quesos y hablar hasta tarde.'),
  ('🎬','Maratón de películas','Tú eliges todas. Yo pongo canchita y mantita.'),
  ('🍝','Cena cocinada por mí','Menú a tu gusto. Los platos también los lavo yo.'),
  ('💆‍♀️','Masaje de una hora','Con música tranquila y sin mirar el reloj.'),
  ('🌅','Atardecer en Barranco','Paseo, helado y foto en el mirador.'),
  ('☕','Desayuno en la cama','El día que quieras, a la hora que quieras.'),
  ('🛍️','Tarde de shopping','Te acompaño, cargo las bolsas y opino con honestidad.'),
  ('🎨','Cita de museo y café','Galería que elijas y un postre después.')
) v(emoji, titulo, detalle)
where not exists (select 1 from public.cupones);

select 'Listo. Cuentas: ' || string_agg(usuario || ' (' || rol || ')', ', ') as resultado from public.perfiles;
