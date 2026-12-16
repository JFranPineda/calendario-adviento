import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { DiaVista } from './api';
import { arteCaja, arteInterior, artePortada, useLamina } from './arte';
import { Icono } from './iconos';

type Hueco = [dia: number, x: number, y: number, w: number, h: number];
/** Cajones de distinto tamaño que encajan sin dejar espacios. Uno para pantallas anchas y otro para celular. */
export const ANCHA = { W: 24, H: 24, cajones: [
  [11, 0, 0, 4, 6], [7, 4, 0, 3, 6], [1, 7, 0, 4, 6], [21, 11, 0, 5, 4], [4, 11, 4, 5, 2], [3, 16, 0, 3, 6], [8, 19, 0, 5, 6],
  [2, 0, 6, 5, 4], [16, 5, 6, 4, 4], [5, 9, 6, 3, 6], [17, 12, 6, 4, 6], [13, 16, 6, 3, 6], [20, 19, 6, 5, 6],
  [22, 0, 10, 2.5, 6], [6, 2.5, 10, 2.5, 6], [15, 5, 10, 4, 4], [10, 9, 12, 3, 2], [18, 12, 12, 3, 2], [9, 15, 12, 4, 2], [23, 19, 12, 5, 2],
  [12, 0, 16, 5, 4], [24, 5, 14, 10, 6], [19, 15, 14, 4, 6], [14, 19, 14, 5, 6], [25, 0, 20, 24, 4],
] as Hueco[] };
export const ANGOSTA = { W: 12, H: 37, cajones: [
  [11, 0, 0, 4, 4], [4, 0, 4, 4, 3], [7, 4, 0, 3, 7], [1, 7, 0, 5, 4], [21, 7, 4, 5, 3],
  [3, 0, 7, 3, 6], [8, 3, 7, 5, 3], [2, 3, 10, 5, 3], [16, 8, 7, 4, 6],
  [5, 0, 13, 4, 3], [22, 0, 16, 4, 4], [17, 4, 13, 4, 4], [13, 4, 17, 4, 3], [20, 8, 13, 4, 3], [6, 8, 16, 4, 4],
  [15, 0, 20, 5, 3], [10, 0, 23, 5, 3], [18, 5, 20, 3, 6], [9, 8, 20, 4, 3], [23, 8, 23, 4, 3],
  [12, 0, 26, 4, 3], [19, 0, 29, 4, 3], [24, 4, 26, 5, 6], [14, 9, 26, 3, 6], [25, 0, 32, 12, 5],
] as Hueco[] };
export const EXTRA_ANCHA = { W: 24, H: 5, cajones: [26, 27, 28, 29, 30, 31].map((d, i) => [d, i * 4, 0, 4, 5] as Hueco) };
export const EXTRA_ANGOSTA = { W: 12, H: 8, cajones: [26, 27, 28, 29, 30, 31].map((d, i) => [d, (i % 3) * 4, i < 3 ? 0 : 4, 4, 4] as Hueco) };

export function useAngosta() {
  const q = useMemo(() => matchMedia('(max-width: 760px)'), []);
  const [a, setA] = useState(q.matches);
  useEffect(() => { const h = () => setA(q.matches); q.addEventListener('change', h); return () => q.removeEventListener('change', h); }, [q]);
  return a;
}

type Props = { dias: DiaVista[]; minis: Record<string, string>; tocar: (d: DiaVista) => void; tiembla: number | null };

function Cajones({ plano, arte, dias, minis, tocar, tiembla }: Props & { plano: typeof ANCHA; arte: string }) {
  const porDia = new Map(dias.map((d) => [d.dia, d]));
  return <>{plano.cajones.map(([n, x, y, w, h], i) => {
    const d = porDia.get(n);
    if (!d) return null;
    const img = d.foto ? minis[d.foto] : undefined;
    const estado = d.completado ? 'ganado' : d.abierto ? 'abierto' : 'cerrado';
    const fondo: CSSProperties = { backgroundImage: arte, backgroundSize: `${(plano.W / w) * 100}% ${(plano.H / h) * 100}%`, backgroundPosition: `${plano.W === w ? 0 : (x / (plano.W - w)) * 100}% ${plano.H === h ? 0 : (y / (plano.H - h)) * 100}%` };
    return (
      <button key={n} data-dia={n} onClick={() => tocar(d)}
        className={`cajon ${estado} p${(n * 7) % 5} ${d.hoy ? 'hoy' : ''} ${tiembla === n ? 'tiembla' : ''} ${h <= 2 ? 'bajo' : ''} ${img ? 'con-foto' : ''} ${w / h > 2.3 && w > 5 ? 'ancho' : ''}`}
        style={{ left: `${(x / plano.W) * 100}%`, top: `${(y / plano.H) * 100}%`, width: `${(w / plano.W) * 100}%`, height: `${(h / plano.H) * 100}%`, '--i': i } as CSSProperties}
        aria-label={`Día ${n}${d.hoy ? ', hoy' : ''}: ${d.completado ? 'ganado' : d.abierto ? 'listo para jugar' : 'cerrado'}${d.viernes ? ', trae cupón' : ''}`}>
        <span className="frente" style={fondo}>
          {img && <img src={img} alt="" loading="lazy" style={{ objectPosition: `50% ${d.foco}%` }} />}
          <i className="muesca" />
          <b>{n}</b>
          {d.viernes && <span className="premio"><Icono id="estrella" /></span>}
          {estado === 'cerrado' && <Icono id="candado" className="candado" />}
        </span>
      </button>
    );
  })}</>;
}

export function Caja(p: Props & { nombre: string; abierta: boolean; abrir: () => void; extra: boolean; estreno: boolean; tituloExtra: string; textoExtra: string }) {
  const angosta = useAngosta();
  const plano = angosta ? ANGOSTA : ANCHA, planoX = angosta ? EXTRA_ANGOSTA : EXTRA_ANCHA;
  const arte = useLamina(useMemo(() => arteCaja(plano.W * 42, plano.H * 42), [plano]), plano.W * 84, plano.H * 84);
  const arteX = useLamina(useMemo(() => arteCaja(planoX.W * 42, planoX.H * 42), [planoX]), planoX.W * 84, planoX.H * 84);
  const [interior, portada] = useMemo(() => [arteInterior(), artePortada()], []);
  const bandeja = useRef<HTMLDivElement>(null);
  useEffect(() => { if (p.estreno) setTimeout(() => bandeja.current?.scrollIntoView({ behavior: 'smooth', block: angosta ? 'end' : 'center' }), angosta ? 1500 : 500); }, [p.estreno]);
  return (
    <div className={`mueble ${p.abierta ? 'abierta' : 'tapada'}`}>
      <Icono id="estrella" className="cima" />
      <div className="tres-d">
        <div className="cuerpo" style={{ '--alto': plano.H / plano.W } as CSSProperties} inert={!p.abierta}>
          <div className="plano" style={{ aspectRatio: `${plano.W} / ${plano.H}` }}><Cajones {...p} plano={plano} arte={arte} /></div>
        </div>
        {(['izq', 'der'] as const).map((l) => (
          <div key={l} className={`puerta ${l}`} aria-hidden="true">
            <div className="afuera" style={{ backgroundImage: portada }}><span>{l === 'izq' ? 'PARA' : p.nombre.toUpperCase()}</span></div>
            <div className="adentro" style={{ backgroundImage: interior }} />
            <i className="tirador" />
          </div>
        ))}
        {!p.abierta && <button className="abrir" onClick={p.abrir}><span>Toca para abrir</span></button>}
      </div>
      {p.extra && p.abierta && (
        <div ref={bandeja} className={`bandeja ${p.estreno ? 'estreno' : ''}`}>
          <div className="bandeja-in">
            <div className="rotulo"><h2>{p.tituloExtra}</h2><p>{p.textoExtra}</p></div>
            <div className="plano extra" style={{ aspectRatio: `${planoX.W} / ${planoX.H}` }}><Cajones {...p} plano={planoX} arte={arteX} /></div>
          </div>
        </div>
      )}
    </div>
  );
}
