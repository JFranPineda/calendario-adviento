// Datos y reglas de la canción del día. La base guarda "Tema · Artista" en un solo campo.
const SEP = ' · ';
export function partirCancion(v: string) {
  const i = v.indexOf(SEP);
  return i < 0 ? { tema: v, artista: '' } : { tema: v.slice(0, i), artista: v.slice(i + SEP.length) };
}
export function unirCancion(tema: string, artista: string) {
  const t = tema.replaceAll('·', '-'), a = artista.replaceAll('·', '-');
  return a ? t + SEP + a : t;
}

/** Identificador del video en cualquier enlace de YouTube o YouTube Music, o null si no es de ahí. */
export function idYoutube(enlace: string): string | null {
  let u: URL;
  try { u = new URL(enlace.trim()); } catch { return null; }
  const sitio = u.hostname.replace(/^(www|m|music)\./, '');
  const id = sitio === 'youtu.be' ? u.pathname.slice(1) : sitio === 'youtube.com' ? u.searchParams.get('v') ?? u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1] : null;
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

export type EstadoCancion = 'lista' | 'arrancando' | 'anuncio' | 'sonando' | 'pausa' | 'toca' | 'corte' | 'falla';
/** YouTube no avisa de los anuncios: se notan porque la canción "no empezó" y aun así el tiempo corre. */
export function estadoDe({ estado, avanza, espera }: { estado: number; avanza: boolean; /** ms desde que se pidió sonar. */ espera: number }): EstadoCancion {
  if (estado === 1) return 'sonando';
  if (estado === 2) return 'pausa';
  if (estado === 3) return 'arrancando';
  return avanza ? 'anuncio' : espera > 4000 ? 'toca' : 'arrancando';
}
export const minutos = (s: number) => { const n = Number.isFinite(s) ? Math.max(0, Math.floor(s)) : 0; return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`; };

// ------------------------------------------------------------------ reproductor de YouTube
export type Reproductor = {
  playVideo(): void; pauseVideo(): void; seekTo(s: number, yaMismo: boolean): void; cueVideoById(id: string): void;
  loadVideoById(o: { videoId: string; startSeconds: number }): void; destroy(): void;
  getPlayerState(): number; getCurrentTime(): number; getDuration(): number;
};
type YT = { Player: new (donde: HTMLElement, o: Record<string, unknown>) => Reproductor };
let cargado: Promise<YT> | null = null;
function cargar(): Promise<YT> {
  return (cargado ??= new Promise<YT>((si, no) => {
    const w = window as unknown as { YT?: YT; onYouTubeIframeAPIReady?: () => void };
    w.onYouTubeIframeAPIReady = () => si(w.YT!);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { cargado = null; s.remove(); no(new Error('YouTube no cargó')); }; // se podrá reintentar
    document.head.append(s);
  }));
}
export async function crearReproductor(caja: HTMLElement, id: string, al: { listo: () => void; falla: (codigo: number) => void }, vivo: () => boolean) {
  const yt = await cargar();
  if (!vivo()) return null;
  const hueco = document.createElement('div'); // YouTube lo reemplaza por su iframe; React no lo ve
  caja.replaceChildren(hueco);
  return new yt.Player(hueco, {
    videoId: id, width: '100%', height: '100%',
    playerVars: { playsinline: 1, controls: 0, disablekb: 1, fs: 0, rel: 0, iv_load_policy: 3, hl: 'es', origin: location.origin },
    events: { onReady: al.listo, onError: (e: { data: number }) => al.falla(e.data) },
  });
}
