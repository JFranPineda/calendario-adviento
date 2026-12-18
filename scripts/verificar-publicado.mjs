// Revisa la página publicada y la base real. Solo lee: no juega, no borra y no cambia nada.
//   CLAVE_JESUS=... node --env-file=.env.produccion scripts/verificar-publicado.mjs https://usuario.github.io/calendario-adviento/
import { createClient } from '@supabase/supabase-js';
import { DIAS_CON_CUPON, nombrarDias } from '../src/fechas.ts';

const pagina = process.argv[2], { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key, CLAVE_JESUS: clave } = process.env;
let mal = 0;
const prueba = async (n, f) => { let r; try { r = await f(); } catch (e) { r = e.message; } if (r !== true) mal++; console.log(r === true ? '  ok ' : 'FALLA', n, r === true ? '' : `→ ${r}`); };
const nuevo = () => createClient(url, key, { auth: { persistSession: false } });
const anon = nuevo(), j = nuevo();
const bajar = async (ruta) => { const r = await fetch(new URL(ruta, pagina)); return { s: r.status, t: await r.text() }; };

console.log('Página');
let html = '', js = '';
await prueba('responde y es esta', async () => { const r = await bajar(''); html = r.t; return (r.s === 200 && html.includes('<title>Para Valia</title>')) || `HTTP ${r.s}`; });
await prueba('no se indexa en buscadores', () => html.includes('noindex') || 'sin noindex');
await prueba('código y estilos cargan', async () => { const a = [...html.matchAll(/(?:src|href)="(\.\/assets\/[^"]+)"/g)].map((m) => m[1]); if (a.length < 2) return 'sin assets'; for (const x of a) { const r = await bajar(x); if (r.s !== 200) return `${x} HTTP ${r.s}`; if (x.endsWith('.js')) js += r.t; } return true; });
await prueba('apunta a esta base', () => js.includes(url) || 'otra URL de Supabase');
await prueba('sin correos ni claves secretas', () => !/@(gmail|uni)\.|sb_secret_[A-Za-z0-9]|service_role/.test(js + html) || 'hay datos privados');
await prueba('instalable en iPhone', async () => { for (const x of ['manifest.webmanifest', 'icono-180.png', 'icono-192.png', 'icono-512.png']) { const r = await bajar(x); if (r.s !== 200) return `${x} HTTP ${r.s}`; } return true; });
await prueba('fotos y carpetas privadas no están', async () => { for (const x of ['fotos-top/', 'privado/setup-listo.sql', 'privado/plan.json', '.env.produccion']) { const r = await bajar(x); if (r.s !== 404) return `${x} HTTP ${r.s}`; } return true; });

console.log('Base, sin haber entrado');
for (const t of ['perfiles', 'ajustes', 'dias', 'preguntas', 'cupones', 'progreso', 'ofertas']) await prueba(`no lee ${t}`, async () => { const { data, error } = await anon.from(t).select('*'); return Boolean(error) || data.length === 0 || 'lee datos'; });
await prueba('no llama funciones de la app', async () => { for (const [f, a] of [['calendario', {}], ['jugar', { p_dia: 1 }], ['completar', { p_dia: 1 }], ['mis_vales', {}]]) if (!(await anon.rpc(f, a)).error) return f; return true; });
await prueba('no ve la lista de fotos', async () => ((await anon.storage.from('fotos').list()).data ?? []).length === 0 || 'lista fotos');
await prueba('no revela correos', async () => (await anon.rpc('correo_para_entrar', { p_usuario: 'valia', p_clave: 'x' + Math.random() })).data === null || 'revela');
await prueba('registro de cuentas nuevas apagado', async () => (await (await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })).json()).disable_signup === true || 'cualquiera puede registrarse');

console.log('Base, como Jesus');
await prueba('entra con su nombre', async () => { const { data: email, error } = await anon.rpc('correo_para_entrar', { p_usuario: 'jesus', p_clave: clave }); if (!email) return error?.message ?? 'contraseña rechazada'; const r = await j.auth.signInWithPassword({ email, password: clave }); return r.error?.message ?? true; });
const { data: perfiles } = await j.from('perfiles').select('*'), v = perfiles?.find((p) => p.usuario === 'valia');
await prueba('cuentas y permisos', () => (v?.rol === 'jugadora' && v.activo && Object.values(v.permisos).every(Boolean) && perfiles.filter((p) => p.rol === 'admin').map((p) => p.usuario).join() === 'jesus') || JSON.stringify(perfiles));
const { data: cal } = await j.rpc('calendario', { p_usuario: v?.id });
const lima = new Date(Date.now() - 5 * 3600_000), fechaLima = lima.toISOString().slice(0, 10), hoy = lima.getUTCMonth() === 11 ? lima.getUTCDate() : lima.getUTCMonth() < 11 ? 0 : 31;
const { data: dias } = await j.from('dias').select('*').order('dia'), aMano = (e) => dias.filter((d) => d.estado === e).map((d) => d.dia);
await prueba('Valia ve abiertos exactamente los días que tocan', () => { const a = cal.dias.filter((d) => d.abierto && d.dia <= 25).map((d) => d.dia); return a.join() === dias.filter((d) => d.dia <= 25 && d.estado !== 'cerrado' && (d.estado === 'abierto' || (d.abre_el ? d.abre_el <= fechaLima : d.dia <= hoy))).map((d) => d.dia).join() || a.join(); });
const especiales = Map.groupBy(dias.filter((d) => d.estado === 'auto' && d.abre_el), (d) => d.abre_el);
for (const [f, l] of [...especiales].sort()) console.log(`       fecha elegida por Jesus, ${f}: ${l.map((d) => d.dia).join(', ')}`);
if (aMano('cerrado').length) console.log('  OJO  cerrados a mano, no se abrirán solos en su fecha:', aMano('cerrado').join(', '));
if (aMano('abierto').length) console.log('  OJO  abiertos a mano, sin esperar su fecha:', aMano('abierto').join(', '));
await prueba('la sorpresa sigue oculta hasta ganar el 25', () => cal.extra === cal.dias.some((d) => d.dia === 25 && d.completado) && cal.dias.length === (cal.extra ? 31 : 25));
await prueba(`traen cupón los días ${nombrarDias(DIAS_CON_CUPON)}`, async () => { const dias = (await j.rpc('calendario')).data.dias.filter((d) => d.cupon).map((d) => d.dia).join(); return dias === DIAS_CON_CUPON.join() || `la base responde: ${dias || 'falta ejecutar el SQL de cupones'}`; });
await prueba('31 juegos distintos', () => (dias?.length === 31 && new Set(dias.map((d) => d.juego)).size === 31) || 'revisar Días y juegos');
await prueba('31 fotos distintas, con título', () => { const f = dias.map((d) => d.foto).filter(Boolean); return (f.length === 31 && new Set(f).size === 31 && dias.every((d) => d.foto_titulo)) || `${f.length} fotos`; });
await prueba('31 canciones con tema, artista y enlace propio de YouTube', async () => { const ids = dias.map((d) => d.cancion_url.match(/[?&]v=([\w-]{11})/)?.[1]); const falta = dias.filter((d, i) => !ids[i] || d.cancion_titulo.split(' · ').filter((x) => x.trim()).length !== 2).map((d) => d.dia); if (falta.length) return 'revisar días ' + falta.join(', '); if (new Set(ids).size !== 31) return 'hay enlaces repetidos'; for (const [i, id] of ids.entries()) { const r = await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`); if (!r.ok) return `día ${i + 1}: YouTube ya no la tiene (HTTP ${r.status})`; } return true; });
await prueba('los títulos de las canciones no están en el código', () => dias.every((d) => !js.includes(d.cancion_url)) || 'hay canciones en el código');
await prueba('cada foto y miniatura se descarga, sin ubicación GPS', async () => { for (const d of dias) for (const r of [d.foto, d.foto?.replace('.jpg', '_mini.jpg')]) { const { data, error } = await j.storage.from('fotos').download(r); if (error) return `día ${d.dia}: ${error.message}`; const b = Buffer.from(await data.arrayBuffer()); if (b.length < 3000 || b.readUInt16BE(0) !== 0xffd8) return `día ${d.dia}: archivo dañado`; if (b.includes('Exif')) return `día ${d.dia}: conserva metadatos`; } return true; });
await prueba('preguntas y cupones suficientes', async () => { const [p, c] = [await j.from('preguntas').select('id').eq('activa', true), await j.from('cupones').select('id').eq('activo', true)]; return (p.data.length >= 1 && c.data.length >= 3) || `${p.data.length} preguntas, ${c.data.length} cupones`; });

console.log(mal ? `\n${mal} por resolver` : '\nTodo en orden');
process.exit(mal ? 1 : 0);
