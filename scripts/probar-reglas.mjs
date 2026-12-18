// Prueba las reglas de la base contra Supabase LOCAL (npx supabase start). Nunca toca producción.
import { createClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const env = JSON.parse(execFileSync('npx', ['supabase', 'status', '-o', 'json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).match(/\{[\s\S]*\}/)[0]);
const URL_ = env.API_URL;
if (!/127\.0\.0\.1|localhost/.test(URL_)) throw new Error('Solo local');
const DB = 'supabase_db_calendario-adviento';
const sql = (q) => execFileSync('docker', ['exec', '-i', DB, 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-qtA'], { input: q, encoding: 'utf8' }).trim();
const fijarHoy = (d) => sql(`create or replace function privado.hoy() returns date language sql stable set search_path='' as $$ select ${d ? `date '${d}'` : `(now() at time zone 'America/Lima')::date`} $$;`);

const svc = createClient(URL_, env.SECRET_KEY, { auth: { persistSession: false } });
const { CLAVE_JESUS = 'solo-local-123', CLAVE_VALIA = 'solo-local-123' } = process.env, CLAVES = { jesus: CLAVE_JESUS, valia: CLAVE_VALIA };
const { data: { users } } = await svc.auth.admin.listUsers();
for (const u of ['jesus', 'valia']) {
  const email = `${u}@calendario.invalid`;
  if (!users.some((x) => x.email === email)) {
    const { error } = await svc.auth.admin.createUser({ email, password: 'provisional-123', email_confirm: true });
    if (error) throw error;
  }
}
const setup = readFileSync(new URL('../supabase/setup.sql', import.meta.url), 'utf8')
  .replaceAll('__CORREO_JESUS__', 'jesus@calendario.invalid').replaceAll('__CORREO_VALIA__', 'valia@calendario.invalid');
sql(setup);
sql(setup); // repetible
for (const [u, c] of Object.entries(CLAVES)) sql(`update auth.users set encrypted_password = extensions.crypt('${c}', extensions.gen_salt('bf')) where email = '${u}@calendario.invalid'`);
sql('truncate public.progreso, public.ofertas, privado.intentos; update public.dias set estado = $$auto$$, abre_el = null;');

let bien = 0, mal = 0;
const prueba = (n, c, extra = '') => { c ? bien++ : mal++; console.log(c ? '  ok ' : 'FALLA', n, c ? '' : extra); };
const entrar = async (u, clave = CLAVES[u]) => {
  const c = createClient(URL_, env.PUBLISHABLE_KEY, { auth: { persistSession: false } });
  const { error } = await c.auth.signInWithPassword({ email: `${u}@calendario.invalid`, password: clave });
  return { c, error };
};
const { c: v } = await entrar('valia');
const { c: j } = await entrar('jesus');
const anon = createClient(URL_, env.PUBLISHABLE_KEY, { auth: { persistSession: false } });
const idV = sql(`select id from public.perfiles where usuario='valia'`);

fijarHoy('2026-12-16');
let cal = (await v.rpc('calendario')).data;
prueba('16 dic: ve 25 días', cal.dias.length === 25);
prueba('16 dic: abiertos exactamente 1 al 16', cal.dias.filter((d) => d.abierto).map((d) => d.dia).join() === Array.from({ length: 16 }, (_, i) => i + 1).join());
const conCupon = (c) => c.dias.filter((d) => d.cupon).map((d) => d.dia).join();
prueba('traen cupón 4, 11, 14, 16, 18, 21, 22 y 25; los de la sorpresa no se adelantan', conCupon(cal) === '4,11,14,16,18,21,22,25', conCupon(cal));
prueba('calendario no filtra juego ni foto de días sin ganar', !JSON.stringify(cal.dias).includes('juego') && cal.dias.every((d) => !d.foto));
prueba('día 17 no se puede abrir', /cerrado/.test((await v.rpc('jugar', { p_dia: 17 })).error?.message));
prueba('día 17 no se puede completar', !!(await v.rpc('completar', { p_dia: 17 })).error);
prueba('día 26 no se puede abrir', !!(await v.rpc('jugar', { p_dia: 26 })).error);
prueba('recompensa sin ganar: no', !!(await v.rpc('recompensa', { p_dia: 4 })).error);
for (const t of ['dias', 'preguntas', 'cupones', 'progreso', 'ofertas', 'perfiles', 'ajustes']) prueba(`Valia no lee ${t}`, ((await v.from(t).select('*')).data ?? []).length === 0);
prueba('Valia no puede insertar progreso', !!(await v.from('progreso').insert({ usuario: idV, dia: 25 })).error);
await v.from('perfiles').update({ rol: 'admin' }).eq('id', idV);
prueba('Valia no puede hacerse admin', sql(`select rol from public.perfiles where id='${idV}'`) === 'jugadora');
prueba('Valia no cambia claves', !!(await v.rpc('admin_cambiar_clave', { p_usuario: idV, p_clave: 'otra-clave-1' })).error);
prueba('anónimo sin acceso', !!(await anon.rpc('calendario')).error && !!(await anon.from('dias').select('*')).error);

// entrar por nombre
const nombre = async (u, c) => (await anon.rpc('correo_para_entrar', { p_usuario: u, p_clave: c }));
prueba('entra con nombre y contraseña', (await nombre(' Valia ', CLAVE_VALIA)).data === 'valia@calendario.invalid' && (await nombre('jesus', CLAVE_JESUS)).data === 'jesus@calendario.invalid');
prueba('sin la contraseña no revela el correo', (await nombre('valia', 'otra')).data === null && (await nombre('nadie', 'x')).data === null);
for (let i = 0; i < 14; i++) await nombre('valia', 'mala' + i);
prueba('frena tras 15 fallos', /Demasiados/.test((await nombre('valia', CLAVE_VALIA)).error?.message));
sql("update privado.intentos set desde = now() - interval '11 minutes'");
prueba('se libera a los 10 minutos', !!(await nombre('valia', CLAVE_VALIA)).data);
prueba('anónimo no llama a nada más', !!(await anon.rpc('jugar', { p_dia: 1 })).error && !!(await anon.rpc('mis_vales')).error && !!(await anon.schema('privado').from('intentos').select('*')).error);

// fotos
const jpg = Buffer.from('/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=', 'base64');
for (const n of ['prueba.jpg', 'prueba_mini.jpg']) await j.storage.from('fotos').upload(n, jpg, { contentType: 'image/jpeg', upsert: true });
const { data: dia4 } = await j.from('dias').select('foto, foto_titulo').eq('dia', 4).single();
if (dia4.foto === 'prueba.jpg') Object.assign(dia4, { foto: null, foto_titulo: '' }); // restos de una corrida interrumpida
await j.from('dias').update({ foto: 'prueba.jpg', foto_titulo: 'Título' }).eq('dia', 4);
prueba('foto bloqueada antes de ganar', !!(await v.storage.from('fotos').download('prueba.jpg')).error);
prueba('Valia no lista ni sube fotos', ((await v.storage.from('fotos').list()).data ?? []).length === 0 && !!(await v.storage.from('fotos').upload('x.jpg', jpg, { contentType: 'image/jpeg' })).error);

// cupones: tres opciones, se elige una
const premio = (await v.rpc('completar', { p_dia: 4 })).data;
const ids = (o) => (o?.opciones ?? []).map((c) => c.id), distintos = (o, n) => ids(o).length === n && new Set(ids(o)).size === n;
prueba('día 4 da 3 cupones distintos', distintos(premio?.oferta, 3), JSON.stringify(ids(premio?.oferta)));
prueba('repetir no cambia los cupones', JSON.stringify((await v.rpc('completar', { p_dia: 4 })).data.oferta) === JSON.stringify(premio.oferta));
prueba('foto visible tras ganar', !(await v.storage.from('fotos').download('prueba.jpg')).error && !(await v.storage.from('fotos').download('prueba_mini.jpg')).error);
prueba('un día sin estrella no da cupón', (await v.rpc('completar', { p_dia: 1 })).data.oferta === null);
prueba('no canjea sin elegir', !!(await v.rpc('canjear_cupon', { p_dia: 4 })).error);
prueba('no elige una opción que no existe', !!(await v.rpc('elegir_cupon', { p_dia: 4, p_opcion: 3 })).error && !!(await v.rpc('elegir_cupon', { p_dia: 4, p_opcion: -1 })).error);
prueba('puede elegir la tercera', (await v.rpc('elegir_cupon', { p_dia: 4, p_opcion: 2 })).data?.elegido === 2);
prueba('no elige dos veces', !!(await v.rpc('elegir_cupon', { p_dia: 4, p_opcion: 0 })).error);
prueba('canjea', !!(await v.rpc('canjear_cupon', { p_dia: 4 })).data?.canjeado_en);
prueba('mis_vales', (await v.rpc('mis_vales')).data.length === 1);
const dia11 = (await v.rpc('completar', { p_dia: 11 })).data.oferta;
prueba('día 11 da 3 y no repite el que ya eligió', distintos(dia11, 3) && !ids(dia11).includes(ids(premio.oferta)[2]));
// ofertas de antes, con 2 opciones
sql("update public.ofertas set opciones = opciones - 2 where dia = 11");
const completa = (await v.rpc('recompensa', { p_dia: 11 })).data.oferta;
prueba('una oferta de 2 sin elegir se completa a 3 y conserva las suyas', distintos(completa, 3) && ids(completa).slice(0, 2).join() === ids(dia11).slice(0, 2).join(), JSON.stringify([ids(dia11), ids(completa)]));
sql("update public.ofertas set opciones = opciones - 2 where dia = 11");
await v.rpc('elegir_cupon', { p_dia: 11, p_opcion: 0 });
prueba('una oferta ya elegida no cambia', ids((await v.rpc('recompensa', { p_dia: 11 })).data.oferta).length === 2);
// pocos cupones activos
sql('create table if not exists privado.prueba_activos as select id from public.cupones where activo; update public.cupones set activo = false where id not in (select id from public.cupones order by id limit 2); delete from public.ofertas where dia = 11');
const pocos = (await v.rpc('recompensa', { p_dia: 11 })).data.oferta;
prueba('con solo 2 activos ofrece 2', distintos(pocos, 2));
sql('update public.cupones set activo = true where id in (select id from privado.prueba_activos); drop table privado.prueba_activos');
prueba('al activar más, se completa a 3', distintos((await v.rpc('recompensa', { p_dia: 11 })).data.oferta, 3));

// lunes y martes desde la semana del 21
fijarHoy('2026-12-22');
prueba('lunes 21 da 3 cupones', distintos((await v.rpc('completar', { p_dia: 21 })).data.oferta, 3));
prueba('martes 22 da 3 cupones', distintos((await v.rpc('completar', { p_dia: 22 })).data.oferta, 3));
prueba('lunes 14 y miércoles 16 dan 3 cupones', distintos((await v.rpc('completar', { p_dia: 14 })).data.oferta, 3) && distintos((await v.rpc('completar', { p_dia: 16 })).data.oferta, 3));
prueba('los demás lunes y martes anteriores, y el 15, no dan cupón', (await Promise.all([1, 7, 8, 15].map(async (d) => (await v.rpc('completar', { p_dia: d })).data.oferta))).every((o) => o === null));
prueba('domingo 20 no da cupón', (await v.rpc('completar', { p_dia: 20 })).data.oferta === null);

// sorpresa del 25
fijarHoy('2026-12-25');
prueba('25 dic sin ganar: sigue en 25 días', (await v.rpc('calendario')).data.dias.length === 25);
await v.rpc('completar', { p_dia: 25 });
cal = (await v.rpc('calendario')).data;
prueba('al ganar el 25 aparecen hasta el 31', cal.extra && cal.dias.length === 31);
prueba('pero 26 a 31 siguen cerrados el 25', cal.dias.filter((d) => d.dia > 25).every((d) => !d.abierto));
fijarHoy('2026-12-26');
prueba('con la sorpresa abierta también traen 28, 29 y 31', conCupon(cal) === '4,11,14,16,18,21,22,25,28,29,31', conCupon(cal));
prueba('26 dic abre el 26 y no el 27', !(await v.rpc('jugar', { p_dia: 26 })).error && !!(await v.rpc('jugar', { p_dia: 27 })).error);

prueba('día 25 da 3 cupones', distintos((await v.rpc('recompensa', { p_dia: 25 })).data.oferta, 3));
prueba('día 26 no da cupón', (await v.rpc('completar', { p_dia: 26 })).data.oferta === null);
fijarHoy('2026-12-29');
prueba('lunes 28 y martes 29 dan 3 cupones', distintos((await v.rpc('completar', { p_dia: 28 })).data.oferta, 3) && distintos((await v.rpc('completar', { p_dia: 29 })).data.oferta, 3));
prueba('día 27 no da cupón', (await v.rpc('completar', { p_dia: 27 })).data.oferta === null);
fijarHoy('2026-12-31');
prueba('día 31 da 3 cupones y se elige uno', distintos((await v.rpc('completar', { p_dia: 31 })).data.oferta, 3) && (await v.rpc('elegir_cupon', { p_dia: 31, p_opcion: 0 })).data?.elegido === 0 && !!(await v.rpc('elegir_cupon', { p_dia: 31, p_opcion: 1 })).error);
sql('update public.ajustes set anio = 2027 where id = 1');
prueba('son fechas fijas: en otro año siguen siendo las mismas', conCupon((await j.rpc('calendario')).data) === '4,11,14,16,18,21,22,25,28,29,31');
sql('update public.ajustes set anio = 2026 where id = 1');
fijarHoy('2026-12-26');

// permisos administrables
await j.from('perfiles').update({ permisos: { calendario: true, jugar: false, fotos: false, cupones: false } }).eq('id', idV);
prueba('Jesus quita jugar, fotos y cupones', !!(await v.rpc('jugar', { p_dia: 2 })).error && !!(await v.storage.from('fotos').download('prueba.jpg')).error && (await v.rpc('mis_vales')).data.length === 0);
await j.from('perfiles').update({ activo: false }).eq('id', idV);
prueba('cuenta desactivada no entra', !!(await v.rpc('calendario')).error);
await j.from('perfiles').update({ activo: true, permisos: { calendario: true, jugar: true, fotos: true, cupones: true } }).eq('id', idV);
await j.from('dias').update({ estado: 'cerrado' }).eq('dia', 3);
prueba('Jesus cierra un día', !!(await v.rpc('jugar', { p_dia: 3 })).error);
await j.from('dias').update({ estado: 'auto' }).eq('dia', 3);
prueba('admin ve 31 abiertos', (await j.rpc('calendario')).data.dias.filter((d) => d.abierto).length === 31);
prueba('admin ve como Valia', (await j.rpc('calendario', { p_usuario: idV })).data.dias.filter((d) => d.abierto).length === 26);
await j.rpc('admin_cambiar_clave', { p_usuario: idV, p_clave: 'nueva-clave-9' });
prueba('clave nueva entra, vieja no', !(await entrar('valia', 'nueva-clave-9')).error && !!(await entrar('valia')).error);
await j.rpc('admin_cambiar_clave', { p_usuario: idV, p_clave: CLAVE_VALIA });
prueba('preguntas: 7, trivia las recibe', (await v.rpc('jugar', { p_dia: 2 })).data.preguntas.length === 7);

// fecha de apertura elegida por Jesus
sql('truncate public.progreso, public.ofertas');
const abiertos = async () => (await v.rpc('calendario')).data.dias.filter((x) => x.abierto).map((x) => x.dia).join(), hasta = (n) => Array.from({ length: n }, (_, i) => i + 1).join();
const abre = async (n) => (await v.rpc('calendario')).data.dias.find((x) => x.dia === n).abre;
fijarHoy('2026-12-16');
await j.from('dias').update({ estado: 'cerrado' }).gte('dia', 7).lte('dia', 18);
prueba('un día cerrado a mano no promete fecha', (await abre(17)) === null, await abre(17));
prueba('uno automático anuncia su medianoche de Lima', Date.parse(await abre(19)) === Date.parse('2026-12-19T05:00:00Z'), await abre(19));
const e1 = (await j.from('dias').update({ estado: 'auto', abre_el: '2026-12-17' }).gte('dia', 7).lte('dia', 13)).error, e2 = (await j.from('dias').update({ estado: 'auto', abre_el: '2026-12-18' }).gte('dia', 14).lte('dia', 18)).error;
prueba('Jesus pone fechas especiales', !e1 && !e2, e1?.message);
prueba('16 dic: solo 1 al 6', (await abiertos()) === hasta(6) && !!(await v.rpc('jugar', { p_dia: 7 })).error, await abiertos());
prueba('la cuenta regresiva usa la fecha especial', Date.parse(await abre(7)) === Date.parse('2026-12-17T05:00:00Z') && Date.parse(await abre(14)) === Date.parse('2026-12-18T05:00:00Z'));
fijarHoy('2026-12-17');
prueba('17 dic: se abre hasta el 13 y el 17 espera', (await abiertos()) === hasta(13) && !!(await v.rpc('jugar', { p_dia: 17 })).error && !(await v.rpc('jugar', { p_dia: 7 })).error, await abiertos());
fijarHoy('2026-12-18');
prueba('18 dic: se abre hasta el 18', (await abiertos()) === hasta(18), await abiertos());
fijarHoy('2026-12-19');
prueba('19 dic: vuelve a uno por día', (await abiertos()) === hasta(19), await abiertos());
await j.from('dias').update({ abre_el: '2026-12-10' }).eq('dia', 28);
prueba('una fecha especial no adelanta la sorpresa', (await v.rpc('calendario')).data.dias.length === 25 && !!(await v.rpc('jugar', { p_dia: 28 })).error);
await v.from('dias').update({ abre_el: '2026-12-01' }).eq('dia', 25);
prueba('Valia no puede cambiar fechas', sql('select abre_el is null from public.dias where dia = 25') === 't');
await j.from('dias').update({ abre_el: null }).gte('dia', 1);

// cuenta demo: copia de Valia con progreso propio
fijarHoy('2026-12-16');
sql("truncate public.progreso, public.ofertas; delete from auth.users where email = 'demo@calendario.invalid'");
const { CLAVE_DEMO = 'demo-local-123' } = process.env;
const demo = readFileSync(new URL('../supabase/crear-demo.sql', import.meta.url), 'utf8');
let sinClave = ''; try { sql(demo); } catch (e) { sinClave = String(e.stderr ?? e.message); }
prueba('demo: avisa si falta la contraseña', /contraseña/.test(sinClave));
await j.from('perfiles').update({ permisos: { calendario: true, jugar: true, fotos: true, cupones: false } }).eq('id', idV);
sql(demo.replaceAll('__CLAVE_DEMO__', CLAVE_DEMO));
const { c: d, error: errorDemo } = await entrar('demo', CLAVE_DEMO);
prueba('demo entra', !errorDemo && (await nombre('demo', CLAVE_DEMO)).data === 'demo@calendario.invalid', errorDemo?.message);
const ver = async (c) => { const { data } = await c.rpc('calendario'); const { id, usuario, nombre: n, ...perfil } = data.perfil; return JSON.stringify({ perfil, dias: data.dias, extra: data.extra, ajustes: data.ajustes }); };
prueba('demo ve exactamente lo mismo que Valia', (await ver(d)) === (await ver(v)));
await j.from('perfiles').update({ permisos: { calendario: true, jugar: true, fotos: true, cupones: true } }).eq('id', idV);
sql(demo.replaceAll('__CLAVE_DEMO__', CLAVE_DEMO));
prueba('repetir el SQL vuelve a copiar los permisos de Valia', (await ver(d)) === (await ver(v)) && (await d.rpc('calendario')).data.perfil.permisos.cupones === true);
const premioDemo = (await d.rpc('completar', { p_dia: 4 })).data;
prueba('demo gana y recibe 3 cupones', distintos(premioDemo?.oferta, 3));
prueba('lo que juega demo no toca a Valia', (await v.rpc('calendario')).data.dias.every((x) => !x.completado) && (await v.rpc('mis_vales')).data.length === 0);
prueba('demo tampoco abre días futuros ni administra', !!(await d.rpc('jugar', { p_dia: 17 })).error && ((await d.from('perfiles').select('*')).data ?? []).length === 0);
await j.from('perfiles').update({ activo: false }).eq('usuario', 'demo');
prueba('desactivada, demo no ve nada', !!(await d.rpc('calendario')).error && !!(await d.rpc('recompensa', { p_dia: 4 })).error);
await j.from('perfiles').update({ activo: true }).eq('usuario', 'demo');

fijarHoy(null);
await j.from('dias').update(dia4).eq('dia', 4);
await j.storage.from('fotos').remove(['prueba.jpg', 'prueba_mini.jpg']);
sql('truncate public.progreso, public.ofertas;');
console.log(`\n${bien} bien, ${mal} mal`);
process.exit(mal ? 1 : 0);
