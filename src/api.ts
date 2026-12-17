import { createClient } from '@supabase/supabase-js';

const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const KEY = import.meta.env.VITE_SUPABASE_KEY as string | undefined;
export const configurado = Boolean(URL_ && KEY);
export const sb = createClient(URL_ || 'http://localhost', KEY || 'sin-configurar');

export type Permiso = 'calendario' | 'jugar' | 'fotos' | 'cupones';
export type Perfil = { id: string; usuario: string; nombre: string; rol: 'admin' | 'jugadora'; activo: boolean; permisos: Record<Permiso, boolean> };
export type Ajustes = { id: number; titulo: string; subtitulo: string; titulo_extra: string; texto_extra: string; de: string; para: string; whatsapp: string; anio: number };
export type DiaVista = { dia: number; fecha: string; /** Vacío si Jesus lo cerró a mano. */ abre: string | null; hoy: boolean; cupon: boolean; abierto: boolean; completado: boolean; foto: string | null; foco: number; foto_titulo: string | null };
export type Calendario = { ahora: string; perfil: Perfil; ajustes: Ajustes; extra: boolean; dias: DiaVista[] };
export type Pregunta = { id: number; tema: string; texto: string; opciones: string[]; correcta: number; explicacion: string; activa: boolean };
export type Cupon = { id: number; emoji: string; titulo: string; detalle: string; activo: boolean };
export type Oferta = { folio: number; usuario: string; dia: number; opciones: Omit<Cupon, 'activo'>[]; elegido: number | null; elegido_en: string | null; canjeado_en: string | null };
export type Partida = { dia: number; juego: string; config: Record<string, unknown>; cancion_titulo: string; cancion_url: string; preguntas: Pregunta[] };
export type Recompensa = { dia: number; foto: string | null; foto_titulo: string; foto_mensaje: string; cancion_titulo: string; cancion_url: string; oferta: Oferta | null };
export type DiaAdmin = { dia: number; juego: string; config: Record<string, unknown>; estado: 'auto' | 'abierto' | 'cerrado'; abre_el?: string | null; foto: string | null; foco: number; foto_titulo: string; foto_mensaje: string; cancion_titulo: string; cancion_url: string };

export class Fallo extends Error {}
const TRADUCCION: [RegExp, string][] = [
  [/invalid login/i, 'Usuario o contraseña incorrectos.'],
  [/failed to fetch|network/i, 'Sin conexión. Revisa tu internet e intenta otra vez.'],
  [/rate limit/i, 'Demasiados intentos. Espera un minuto.'],
  [/jwt|session/i, 'Tu sesión venció. Vuelve a entrar.'],
];
export function mensaje(e: unknown) {
  const m = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e);
  return TRADUCCION.find(([r]) => r.test(m))?.[1] ?? m;
}

async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Fallo(mensaje(error));
  return data as T;
}

export const api = {
  async entrar(usuario: string, clave: string) {
    const u = usuario.trim().toLowerCase();
    const email = u.includes('@') ? u : await rpc<string | null>('correo_para_entrar', { p_usuario: u, p_clave: clave });
    if (!email) throw new Fallo('Usuario o contraseña incorrectos.');
    const { error } = await sb.auth.signInWithPassword({ email, password: clave });
    if (error) throw new Fallo(mensaje(error));
  },
  salir: () => sb.auth.signOut({ scope: 'local' }),
  async calendario(como?: string) {
    const c = await rpc<Calendario>('calendario', como ? { p_usuario: como } : {});
    // Una base sin actualizar todavía responde "viernes" en lugar de "cupon".
    return { ...c, dias: c.dias.map((d) => ({ ...d, cupon: d.cupon ?? (d as unknown as { viernes?: boolean }).viernes ?? false })) };
  },
  jugar: (dia: number) => rpc<Partida>('jugar', { p_dia: dia }),
  completar: (dia: number) => rpc<Recompensa>('completar', { p_dia: dia }),
  recompensa: (dia: number) => rpc<Recompensa>('recompensa', { p_dia: dia }),
  misVales: () => rpc<Oferta[]>('mis_vales'),
  elegir: (dia: number, opcion: number) => rpc<Oferta>('elegir_cupon', { p_dia: dia, p_opcion: opcion }),
  canjear: (dia: number) => rpc<Oferta>('canjear_cupon', { p_dia: dia }),
  cambiarClave: (usuario: string, clave: string) => rpc<null>('admin_cambiar_clave', { p_usuario: usuario, p_clave: clave }),
};

/** Lectura y escritura directa de tablas. La base solo lo permite a la cuenta admin. */
export async function tabla<T>(nombre: string, orden: string): Promise<T[]> {
  const { data, error } = await sb.from(nombre).select('*').order(orden);
  if (error) throw new Fallo(mensaje(error));
  return data as T[];
}
export async function ok<T>(p: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new Fallo(mensaje(error));
  return data;
}

// ------------------------------------------------------------------ fotos
export const mini = (ruta: string) => ruta.replace(/\.jpg$/, '_mini.jpg');
const cache = new Map<string, { url: string; vence: number }>();

/** Enlaces firmados por una hora: las fotos no tienen dirección pública. */
export async function urlsFotos(rutas: string[]): Promise<Record<string, string>> {
  const ahora = Date.now();
  const faltan = [...new Set(rutas)].filter((r) => (cache.get(r)?.vence ?? 0) < ahora);
  if (faltan.length) {
    const { data, error } = await sb.storage.from('fotos').createSignedUrls(faltan, 3600);
    if (error) throw new Fallo(mensaje(error));
    for (const d of data) if (d.path && d.signedUrl) cache.set(d.path, { url: d.signedUrl, vence: ahora + 50 * 60_000 });
  }
  return Object.fromEntries(rutas.filter((r) => cache.has(r)).map((r) => [r, cache.get(r)!.url]));
}

async function reducir(archivo: Blob, lado: number, calidad: number): Promise<Blob> {
  const img = await createImageBitmap(archivo, { imageOrientation: 'from-image' });
  const k = Math.min(1, lado / Math.max(img.width, img.height));
  const c = document.createElement('canvas');
  c.width = Math.round(img.width * k);
  c.height = Math.round(img.height * k);
  c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
  return new Promise((si, no) => c.toBlob((b) => (b ? si(b) : no(new Fallo('No pude leer esa imagen'))), 'image/jpeg', calidad));
}

/** Sube la foto y su miniatura. Pasar por canvas también borra la ubicación GPS del archivo. */
export async function subirFoto(archivo: File): Promise<string> {
  const ruta = `${crypto.randomUUID()}.jpg`;
  for (const [nombre, lado, q] of [[ruta, 1600, 0.86], [mini(ruta), 420, 0.8]] as const) {
    await ok(sb.storage.from('fotos').upload(nombre, await reducir(archivo, lado, q), { contentType: 'image/jpeg', cacheControl: '31536000' }));
  }
  return ruta;
}
