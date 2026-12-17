// Registra la canción de cada día (tema, artista y enlace) desde privado/canciones.json:
//   [{ "dia": 1, "titulo": "…", "artista": "…", "url": "https://music.youtube.com/watch?v=…" }, …]
//   node --env-file=.env.produccion scripts/subir-canciones.mjs            (respeta los días que ya tienen canción)
//   node --env-file=.env.produccion scripts/subir-canciones.mjs --forzar   (reemplaza todas)
// Solo cambia la canción: no toca fotos, mensajes ni juegos. Pide la contraseña de jesus.
import { createClient } from '@supabase/supabase-js';
import { readFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key } = process.env;
if (!url || !key) throw new Error('Faltan VITE_SUPABASE_URL y VITE_SUPABASE_KEY. Usa --env-file=.env.produccion');
const lista = JSON.parse(readFileSync(new URL('../privado/canciones.json', import.meta.url), 'utf8'));
const mala = lista.find((c) => !(c.dia >= 1 && c.dia <= 31) || !c.titulo?.trim() || !c.artista?.trim() || !/[?&]v=[\w-]{11}(&|$)/.test(c.url));
if (mala || new Set(lista.map((c) => c.dia)).size !== lista.length) throw new Error('Revisa privado/canciones.json: ' + JSON.stringify(mala ?? 'hay días repetidos'));

async function pedirClave() {
  if (process.env.CLAVE_JESUS) return process.env.CLAVE_JESUS;
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  return new Promise((si) => { rl.question(`Contraseña de jesus en ${url}: `, (r) => { rl.close(); console.log(); si(r); }); rl._writeToOutput = () => {}; });
}
const sb = createClient(url, key, { auth: { persistSession: false } });
const ok = ({ data, error }) => { if (error) throw error; return data; };
const password = await pedirClave(), email = ok(await sb.rpc('correo_para_entrar', { p_usuario: 'jesus', p_clave: password }));
if (!email) throw new Error('Contraseña incorrecta');
ok(await sb.auth.signInWithPassword({ email, password }));

const hay = new Map(ok(await sb.from('dias').select('dia, cancion_titulo, cancion_url')).map((d) => [d.dia, d]));
const forzar = process.argv.includes('--forzar');
for (const { dia, titulo, artista, url: enlace } of lista) {
  const a = hay.get(dia), nueva = { cancion_titulo: [titulo, artista].map((x) => x.trim().replaceAll('·', '-')).join(' · '), cancion_url: enlace.trim() };
  if (a.cancion_titulo === nueva.cancion_titulo && a.cancion_url === nueva.cancion_url) { console.log(`Día ${dia}: ya estaba`); continue; }
  if ((a.cancion_titulo || a.cancion_url) && !forzar) { console.log(`Día ${dia}: ya tiene otra canción, la dejo`); continue; }
  const r = ok(await sb.from('dias').update(nueva).eq('dia', dia).select('dia'));
  if (r.length !== 1) throw new Error(`Día ${dia}: la base no guardó el cambio`);
  console.log(`Día ${dia}: ${nueva.cancion_titulo}`);
}
console.log('Listo.');
