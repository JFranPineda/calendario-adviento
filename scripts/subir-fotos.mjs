// Sube las fotos de fotos-top/ a Supabase según privado/plan.json, una por día.
//   node --env-file=.env.produccion scripts/subir-fotos.mjs            (omite los días que ya tienen foto)
//   node --env-file=.env.produccion scripts/subir-fotos.mjs --dias 2,7 (reemplaza solo esos)
//   node --env-file=.env.produccion scripts/subir-fotos.mjs --forzar   (reemplaza todas menos las de INTACTOS)
// Pide la contraseña de jesus. sharp elimina los metadatos, incluida la ubicación GPS.
import { createClient } from '@supabase/supabase-js';
import { existsSync, readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import sharp from 'sharp';
import { elegirDias } from './dias.mjs';

const raiz = new URL('../', import.meta.url), { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key } = process.env;
if (!url || !key) throw new Error('Faltan VITE_SUPABASE_URL y VITE_SUPABASE_KEY. Usa --env-file=.env.produccion');
// Si hay una versión retocada en fotos-top/edited/, se usa esa.
const ubicar = (f) => ['fotos-top/edited/', 'fotos-top/'].map((d) => new URL(d + f, raiz)).find((u) => existsSync(u));
const plan = JSON.parse(readFileSync(new URL('privado/plan.json', raiz), 'utf8'));
const faltan = Object.values(plan).filter(([f]) => !ubicar(f));
if (faltan.length) throw new Error('No encuentro: ' + faltan.map(([f]) => f).join(', '));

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

const antes = new Map(ok(await sb.from('dias').select('dia, foto, foto_mensaje')).map((d) => [d.dia, d]));
const elegidos = elegirDias({ plan, conFoto: [...antes.values()].filter((d) => d.foto).map((d) => d.dia), args: process.argv.slice(2) });
if (!elegidos.length) console.log('Todos los días ya tienen foto. Para cambiar algunas: --dias 2,7');
for (const dia of elegidos) {
  const [archivo, titulo, foco = 45] = plan[dia], { foto: vieja, foto_mensaje: nota } = antes.get(dia);
  const ruta = `${randomUUID()}.jpg`, img = sharp(fileURLToPath(ubicar(archivo))).rotate();
  for (const [nombre, lado, q] of [[ruta, 1600, 86], [ruta.replace('.jpg', '_mini.jpg'), 420, 80]]) {
    const buf = await img.clone().resize(lado, lado, { fit: 'inside', withoutEnlargement: true }).jpeg({ quality: q, mozjpeg: true }).toBuffer();
    ok(await sb.storage.from('fotos').upload(nombre, buf, { contentType: 'image/jpeg', cacheControl: '31536000' }));
  }
  if (ok(await sb.from('dias').update({ foto: ruta, foto_titulo: titulo, foco }).eq('dia', dia).select('dia')).length !== 1) throw new Error(`Día ${dia}: la base no guardó el cambio`);
  if (vieja) await sb.storage.from('fotos').remove([vieja, vieja.replace('.jpg', '_mini.jpg')]);
  console.log(`Día ${dia}: ${titulo}${vieja && nota ? `  ← revisa su mensaje, era para la foto anterior: "${nota}"` : ''}`);
}
console.log('Listo.');
