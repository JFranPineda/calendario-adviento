-- =====================================================================
--  Cuenta de pruebas "demo": copia el rol y los permisos actuales de Valia,
--  con progreso y cupones propios. Nada de lo que haga afecta a Valia.
--  Reemplazar __CLAVE_DEMO__ y ejecutar en SQL Editor. Repetirlo vuelve a
--  copiar los permisos y la contraseña, sin borrar lo jugado.
--  Para apagarla: Panel > Cuentas > Demo > Cuenta activa.
-- =====================================================================
do $$
declare
  v_correo text := 'demo@calendario.invalid';
  v_clave  text := '__CLAVE_DEMO__';
  v_id     uuid;
begin
  if left(v_clave, 2) = '__' then raise exception 'Falta poner la contraseña de demo en este archivo'; end if;
  if not exists (select 1 from public.perfiles where usuario = 'valia') then raise exception 'Primero ejecuta setup.sql'; end if;

  select id into v_id from auth.users where email = v_correo;
  if v_id is null then
    v_id := gen_random_uuid();
    insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
      raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated', v_correo,
      extensions.crypt(v_clave, extensions.gen_salt('bf', 10)), now(),
      '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');
    insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text, 'email',
      jsonb_build_object('sub', v_id::text, 'email', v_correo, 'email_verified', true, 'phone_verified', false), now(), now(), now());
  else
    update auth.users set encrypted_password = extensions.crypt(v_clave, extensions.gen_salt('bf', 10)), updated_at = now() where id = v_id;
  end if;

  insert into public.perfiles (id, usuario, nombre, rol, permisos)
  select v_id, 'demo', 'Demo', rol, permisos from public.perfiles where usuario = 'valia'
  on conflict (id) do update set rol = excluded.rol, permisos = excluded.permisos, activo = true;
end $$;

select 'Listo. Cuentas: ' || string_agg(usuario || ' (' || rol || ')', ', ' order by usuario) as resultado from public.perfiles;
