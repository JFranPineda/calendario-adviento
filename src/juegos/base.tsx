import { useCallback, useEffect, useRef, useState, type FC } from 'react';
import type { Pregunta } from '../api';

export type Props = { cfg: Record<string, any>; ganar: () => void; preguntas: Pregunta[] };
/** Campo editable desde el panel. `pares` son líneas "palabra | pista". */
export type Campo = { k: string; l: string; t: 'texto' | 'numero' | 'lista' | 'pares'; def: string | number | string[]; ayuda?: string; min?: number; max?: number; solo?: 'letras' | 'numeros' };
export type Juego = { ajustar?: (cfg: Record<string, any>) => Record<string, any>; id: string; nombre: string; icono: string; guia: string; campos: Campo[]; C: FC<Props> };

export const barajar = <T,>(a: readonly T[]): T[] => {
  const b = [...a];
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
};
export const rango = (n: number) => Array.from({ length: n }, (_, i) => i);
export const uno = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)];

/** Mayúsculas sin tildes; conserva la Ñ. */
export const limpiar = (s: string) =>
  s.toUpperCase().replace(/Ñ/g, '\u0001').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\u0001/g, 'Ñ');
export const soloLetras = (s: string) => limpiar(s).replace(/[^A-ZÑ]/g, '');
export const pares = (l: string[]) =>
  l.map((x) => { const [a, ...b] = x.split('|'); return { palabra: soloLetras(a), pista: b.join('|').trim() }; }).filter((p) => p.palabra);

export function useTecla(fn: (tecla: string, e: KeyboardEvent) => void) {
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (!e.ctrlKey && !e.metaKey && !e.altKey) ref.current(e.key, e); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);
}

/** Temporizadores que se limpian solos al cerrar el juego. */
export function useLuego() {
  const ids = useRef<number[]>([]);
  useEffect(() => () => ids.current.forEach(clearTimeout), []);
  return useCallback((fn: () => void, ms: number) => { ids.current.push(window.setTimeout(fn, ms)); }, []);
}

/** Bucle por cuadro; recibe los segundos transcurridos. */
export function useBucle(activo: boolean, paso: (dt: number) => void) {
  const ref = useRef(paso);
  ref.current = paso;
  useEffect(() => {
    if (!activo) return;
    let id = 0, antes = performance.now();
    const t = (ahora: number) => { ref.current(Math.min(0.05, (ahora - antes) / 1000)); antes = ahora; id = requestAnimationFrame(t); };
    id = requestAnimationFrame(t);
    return () => cancelAnimationFrame(id);
  }, [activo]);
}

export type Dir = 'arriba' | 'abajo' | 'izquierda' | 'derecha';
export const DELTA: Record<Dir, [number, number]> = { arriba: [0, -1], abajo: [0, 1], izquierda: [-1, 0], derecha: [1, 0] };
const FLECHAS: Record<string, Dir> = { ArrowUp: 'arriba', ArrowDown: 'abajo', ArrowLeft: 'izquierda', ArrowRight: 'derecha' };

/** Flechas del teclado y deslizar el dedo, con una sola función. */
export function useDireccion(mover: (d: Dir) => void) {
  const ini = useRef<[number, number] | null>(null);
  useTecla((t, e) => { if (FLECHAS[t]) { e.preventDefault(); mover(FLECHAS[t]); } });
  return {
    onPointerDown: (e: React.PointerEvent) => { ini.current = [e.clientX, e.clientY]; },
    onPointerUp: (e: React.PointerEvent) => {
      if (!ini.current) return;
      const dx = e.clientX - ini.current[0], dy = e.clientY - ini.current[1];
      ini.current = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 22) return;
      mover(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'derecha' : 'izquierda') : dy > 0 ? 'abajo' : 'arriba');
    },
    style: { touchAction: 'none' as const },
  };
}

export const Cruceta = ({ mover }: { mover: (d: Dir) => void }) => (
  <div className="cruceta">
    {(['arriba', 'izquierda', 'abajo', 'derecha'] as Dir[]).map((d) => (
      <button key={d} className={'c-' + d} aria-label={d} onClick={() => mover(d)}>
        <svg viewBox="0 0 20 20"><path d="M10 5l6 8H4z" fill="currentColor" /></svg>
      </button>
    ))}
  </div>
);

export const Marcador = ({ izq, der }: { izq?: React.ReactNode; der?: React.ReactNode }) => (
  <div className="marcador"><span>{izq}</span><span>{der}</span></div>
);

export const Teclado = ({ pulsar, estado = {}, enviar, borrar = enviar }: { pulsar: (l: string) => void; estado?: Record<string, string>; enviar?: boolean; borrar?: boolean }) => (
  <div className="teclado">
    {['QWERTYUIOP', 'ASDFGHJKLÑ', 'ZXCVBNM'].map((fila, i) => (
      <div key={fila}>
        {i === 2 && enviar && <button className="ancha" onClick={() => pulsar('Enter')}>Enviar</button>}
        {[...fila].map((l) => <button key={l} className={estado[l] ?? ''} onClick={() => pulsar(l)}>{l}</button>)}
        {i === 2 && borrar && <button className="ancha" aria-label="Borrar" onClick={() => pulsar('Backspace')}>⌫</button>}
      </div>
    ))}
  </div>
);

/** Ejecuta `ganar` una sola vez, tras una pausa breve para ver la jugada final. */
export function useVictoria(ganar: () => void, ms = 700) {
  const [hecho, setHecho] = useState(false);
  const luego = useLuego();
  const ya = useRef(false);
  return [hecho, useCallback(() => {
    if (ya.current) return;
    ya.current = true;
    setHecho(true);
    luego(ganar, ms);
  }, [ganar, luego, ms])] as const;
}
