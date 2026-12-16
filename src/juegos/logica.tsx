import { useMemo, useRef, useState } from 'react';
import { escena, useLamina } from '../arte';
import { Icono, ICONOS } from '../iconos';
import { barajar, Cruceta, DELTA, Marcador, rango, uno, useDireccion, useLuego, useVictoria, type Dir, type Props } from './base';

export function Memoria({ cfg, ganar }: Props) {
  const n = Math.min(10, Math.max(3, cfg.parejas));
  const cartas = useMemo(() => barajar([...ICONOS.slice(0, n), ...ICONOS.slice(0, n)]), []);
  const [vistas, setVistas] = useState<number[]>([]);
  const [hechas, setHechas] = useState<string[]>([]);
  const [intentos, setIntentos] = useState(0);
  const [, fin] = useVictoria(ganar);
  const luego = useLuego();
  const tocar = (i: number) => {
    if (vistas.length === 2 || vistas.includes(i) || hechas.includes(cartas[i])) return;
    const v = [...vistas, i];
    setVistas(v);
    if (v.length < 2) return;
    setIntentos(intentos + 1);
    const par = cartas[v[0]] === cartas[v[1]];
    luego(() => {
      setVistas([]);
      if (!par) return;
      const h = [...hechas, cartas[i]];
      setHechas(h);
      if (h.length === n) fin();
    }, par ? 420 : 900);
  };
  return (
    <div className="memoria">
      <Marcador izq={`Intentos: ${intentos}`} der={`Parejas: ${hechas.length}/${n}`} />
      <div className="rejilla" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        {cartas.map((c, i) => {
          const abierta = vistas.includes(i) || hechas.includes(c);
          return <button key={i} className={'carta ' + (abierta ? 'abierta ' : '') + (hechas.includes(c) ? 'hecha' : '')} aria-label={abierta ? c : 'Carta tapada'} data-c={import.meta.env.DEV ? c : undefined} onClick={() => tocar(i)}>
            <span className="dorso"><Icono id="estrella" /></span><span className="cara">{abierta && <Icono id={c} />}</span></button>;
        })}
      </div>
    </div>
  );
}

const pos = (i: number, n: number) => `${((i % n) / (n - 1)) * 100}% ${(Math.floor(i / n) / (n - 1)) * 100}%`;

export function Rompecabezas({ cfg, ganar }: Props) {
  const n = Math.min(6, Math.max(2, cfg.lado));
  const img = useLamina(useMemo(() => escena('tacon', 31), []), 1000, 1000);
  const [p, setP] = useState(() => { let b = barajar(rango(n * n)); while (b.every((x, i) => x === i)) b = barajar(b); return b; });
  const [sel, setSel] = useState<number | null>(null);
  const [hecho, fin] = useVictoria(ganar, 1500);
  const tocar = (i: number) => {
    if (hecho) return;
    if (sel === null) return setSel(i);
    const q = [...p];
    [q[sel], q[i]] = [q[i], q[sel]];
    setP(q);
    setSel(null);
    if (q.every((x, k) => x === k)) fin();
  };
  return (
    <div>
      <Marcador izq="Toca dos piezas para cambiarlas" der={`${p.filter((x, i) => x === i).length}/${n * n}`} />
      <div className={'puzzle ' + (hecho ? 'hecho' : '')} style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {p.map((x, i) => <button key={i} data-p={x} aria-label={`Pieza ${x + 1}`} className={sel === i ? 'sel' : ''} onClick={() => tocar(i)} style={{ backgroundImage: img, backgroundSize: `${n * 100}%`, backgroundPosition: pos(x, n) }} />)}
      </div>
    </div>
  );
}

export function Deslizante({ ganar }: Props) {
  const n = 3, img = useLamina(useMemo(() => escena('mariposa', 52), []), 1000, 1000);
  const vecinos = (h: number) => [h % n > 0 && h - 1, h % n < n - 1 && h + 1, h >= n && h - n, h < n * (n - 1) && h + n].filter((x): x is number => x !== false);
  const [p, setP] = useState(() => {
    const b = rango(n * n);
    let h = n * n - 1, antes = -1;
    for (let k = 0; k < 60 || b.every((x, i) => x === i); k++) {
      const v = uno(vecinos(h).filter((x) => x !== antes));
      [b[h], b[v]] = [b[v], b[h]];
      antes = h;
      h = v;
    }
    return b;
  });
  const [pasos, setPasos] = useState(0);
  const [hecho, fin] = useVictoria(ganar, 1400);
  const h = p.indexOf(n * n - 1);
  const tocar = (i: number) => {
    if (hecho || !vecinos(h).includes(i)) return;
    const q = [...p];
    [q[h], q[i]] = [q[i], q[h]];
    setP(q);
    setPasos(pasos + 1);
    if (q.every((x, k) => x === k)) fin();
  };
  const dir = useDireccion((d) => { const [dx, dy] = DELTA[d], x = (h % n) - dx, y = Math.floor(h / n) - dy; if (x >= 0 && x < n && y >= 0 && y < n) tocar(y * n + x); });
  return (
    <div>
      <Marcador izq="Desliza las piezas al hueco" der={`Movimientos: ${pasos}`} />
      <div className={'puzzle desliza ' + (hecho ? 'hecho' : '')} {...dir}>
        {rango(n * n).map((x) => {
          const i = p.indexOf(x), vacia = x === n * n - 1;
          return <button key={x} data-p={x} data-i={i} aria-label={vacia ? 'Hueco' : `Pieza ${x + 1}`} onClick={() => tocar(i)} className={vacia && !hecho ? 'vacia' : ''}
            style={{ left: `${((i % n) / n) * 100}%`, top: `${(Math.floor(i / n) / n) * 100}%`, width: `${100 / n}%`, height: `${100 / n}%`, backgroundImage: img, backgroundSize: `${n * 100}%`, backgroundPosition: pos(x, n) }}><small>{x + 1}</small></button>;
        })}
      </div>
    </div>
  );
}

const LADO = 4;
const tocaLuces = (c: number) => [c, c % LADO > 0 ? c - 1 : -1, c % LADO < LADO - 1 ? c + 1 : -1, c - LADO, c + LADO].filter((x) => x >= 0 && x < LADO * LADO);
export const ventanaApagada = (s: Set<number>, i: number) => tocaLuces(i).filter((x) => s.has(x)).length % 2 === 1;
/** Algunas combinaciones de toques se anulan entre sí y dejarían todo encendido desde el inicio. */
export function crearLuces(pasos: number) {
  for (;;) {
    const s = new Set(barajar(rango(LADO * LADO)).slice(0, Math.min(8, Math.max(2, pasos))));
    if (rango(LADO * LADO).some((i) => ventanaApagada(s, i))) return s;
  }
}
export function Luces({ cfg, ganar }: Props) {
  const n = LADO;
  // Cada casilla de `falta` es un toque pendiente: de ahí sale una pista que siempre sirve.
  const [falta, setFalta] = useState(() => crearLuces(cfg.pasos));
  const [pista, setPista] = useState<number | null>(null);
  const [hecho, fin] = useVictoria(ganar, 1100);
  const apagada = ventanaApagada;
  const pulsar = (i: number) => {
    if (hecho) return;
    const s = new Set(falta);
    s.has(i) ? s.delete(i) : s.add(i);
    setFalta(s);
    setPista(null);
    if (rango(n * n).every((k) => !apagada(s, k))) fin();
  };
  return (
    <div>
      <Marcador izq="Cada ventana cambia también a sus vecinas" der={`${rango(n * n).filter((i) => !apagada(falta, i)).length}/16`} />
      <div className="edificio">{rango(n * n).map((i) => <button key={i} className={(apagada(falta, i) ? '' : 'luz ') + (pista === i ? 'pista' : '')} aria-label={`Ventana ${i + 1} ${apagada(falta, i) ? 'apagada' : 'encendida'}`} onClick={() => pulsar(i)} />)}</div>
      <button className="btn suave" onClick={() => setPista([...falta][0] ?? null)}>Dame una pista</button>
    </div>
  );
}

const COL = ['#e0254b', '#f0b64a', '#8a5be0', '#3fb6a8', '#4b7bf0'];
const CAP = 4;
const servir = (t: number[][], a: number, b: number) => {
  const A = t[a], B = t[b];
  if (a === b || !A.length || B.length >= CAP || (B.length && B[B.length - 1] !== A[A.length - 1])) return null;
  const c = A[A.length - 1], r = t.map((x) => [...x]);
  while (r[a].length && r[a][r[a].length - 1] === c && r[b].length < CAP) r[b].push(r[a].pop()!);
  return r;
};
const ordenado = (t: number[][]) => t.every((x) => !x.length || (x.length === CAP && x.every((c) => c === x[0])));
function soluble(t0: number[][]) {
  const vistos = new Set<string>(), pila = [t0];
  while (pila.length && vistos.size < 30000) {
    const t = pila.pop()!;
    if (ordenado(t)) return true;
    const k = t.map((x) => x.join('')).sort().join('|');
    if (vistos.has(k)) continue;
    vistos.add(k);
    for (let a = 0; a < t.length; a++) for (let b = 0; b < t.length; b++) { const r = servir(t, a, b); if (r) pila.push(r); }
  }
  return false;
}
export function Frascos({ cfg, ganar }: Props) {
  const inicial = useMemo(() => {
    const k = Math.min(5, Math.max(2, cfg.colores));
    for (;;) {
      const m = barajar(rango(k * CAP).map((i) => i % k)), t = [...rango(k).map((i) => m.slice(i * CAP, i * CAP + CAP)), [], []];
      if (!ordenado(t) && soluble(t)) return t;
    }
  }, []);
  const [hist, setHist] = useState([inicial]);
  const [sel, setSel] = useState<number | null>(null);
  const [hecho, fin] = useVictoria(ganar, 900);
  const t = hist[hist.length - 1];
  const tocar = (i: number) => {
    if (hecho) return;
    if (sel === null) return t[i].length ? setSel(i) : undefined;
    const r = servir(t, sel, i);
    setSel(null);
    if (!r) return;
    setHist([...hist, r]);
    if (ordenado(r)) fin();
  };
  return (
    <div>
      <Marcador izq="Toca un frasco y luego otro para verter" der={`Movimientos: ${hist.length - 1}`} />
      <div className="frascos">{t.map((x, i) => <button key={i} data-t={x.join('')} aria-label={`Frasco ${i + 1}`} className={sel === i ? 'sel' : ''} onClick={() => tocar(i)}><span>{x.map((c, k) => <i key={k} style={{ background: COL[c] }} />)}</span></button>)}</div>
      <div className="fila-btn"><button className="btn suave" disabled={hist.length < 2 || hecho} onClick={() => setHist(hist.slice(0, -1))}>Deshacer</button><button className="btn suave" disabled={hist.length < 2 || hecho} onClick={() => setHist([inicial])}>Empezar de nuevo</button></div>
    </div>
  );
}

// Cambios que de verdad se notan: girar una estrella o teñir una flor blanca no se ve.
const GIRABLES = ['tacon', 'mariposa', 'rayo', 'frasco', 'atomizador', 'corazon', 'lazo', 'luna', 'copa', 'regalo'] as const;
const TENIBLES = ['tacon', 'mariposa', 'capsula', 'rayo', 'frasco', 'atomizador', 'corazon', 'lazo', 'luna', 'regalo'] as const;
export function crearIntruso(r: number) {
  const tipo = (['otro', 'giro', 'color', 'tamano'] as const)[r % 4], lado = Math.min(6, 3 + Math.floor(r / 2));
  const base: string = uno<string>(tipo === 'giro' ? GIRABLES : tipo === 'color' ? TENIBLES : ICONOS);
  return { lado, base, otro: uno<string>(ICONOS.filter((x) => x !== base)), tipo, i: Math.floor(Math.random() * lado * lado) };
}
export function Intruso({ cfg, ganar }: Props) {
  const rondas = Math.max(1, cfg.rondas);
  const [r, setR] = useState(0);
  const [t, setT] = useState(() => crearIntruso(0));
  const [mal, setMal] = useState<number | null>(null);
  const [hecho, fin] = useVictoria(ganar, 500);
  const luego = useLuego();
  const tocar = (i: number) => {
    if (hecho) return;
    if (i !== t.i) { setMal(i); return luego(() => setMal(null), 400); }
    if (r + 1 >= rondas) return fin();
    setR(r + 1);
    setT(crearIntruso(r + 1));
  };
  const raro: React.CSSProperties = { otro: {}, giro: { transform: 'scaleX(-1) rotate(24deg)' }, color: { filter: 'hue-rotate(80deg)' }, tamano: { transform: 'scale(.7)' } }[t.tipo];
  return (
    <div>
      <Marcador izq="Uno es diferente. ¿Cuál?" der={`Ronda ${Math.min(r + 1, rondas)} de ${rondas}`} />
      <div className="intruso" style={{ gridTemplateColumns: `repeat(${t.lado}, minmax(0, 1fr))` }}>{rango(t.lado ** 2).map((i) => <button key={r + '-' + i} data-x={import.meta.env.DEV && i === t.i ? 1 : undefined} aria-label={`Figura ${i + 1}`} className={mal === i ? 'tiembla' : ''} onClick={() => tocar(i)}><Icono id={i === t.i && t.tipo === 'otro' ? t.otro : t.base} style={i === t.i ? raro : undefined} /></button>)}</div>
    </div>
  );
}

export function Notas({ cfg, ganar }: Props) {
  const NIVELES = [['salida', 'Salida', 'Lo primero que hueles'], ['corazon', 'Corazón', 'El alma del perfume'], ['fondo', 'Fondo', 'Lo que se queda en la piel']] as const;
  const notas = useMemo(() => barajar(NIVELES.flatMap(([k]) => (cfg[k] as string[]).filter(Boolean).map((n) => ({ n, k })))), []);
  const [sitio, setSitio] = useState<Record<string, string>>({});
  const [sel, setSel] = useState<string | null>(null);
  const [aviso, setAviso] = useState('');
  const [hecho, fin] = useVictoria(ganar, 1000);
  const libres = notas.filter((x) => !sitio[x.n]);
  const revisar = () => {
    const buenas = Object.fromEntries(notas.filter((x) => sitio[x.n] === x.k).map((x) => [x.n, x.k]));
    const errores = notas.length - Object.keys(buenas).length;
    if (!errores) return fin();
    setSitio(buenas);
    setAviso(errores === 1 ? 'Una nota volvió a la mesa.' : `${errores} notas volvieron a la mesa.`);
  };
  return (
    <div className="notas">
      <p>Arma la pirámide de <strong>{cfg.perfume}</strong>: toca una nota y luego su nivel.</p>
      <div className="fichas-n">{libres.map((x) => <button key={x.n} className={sel === x.n ? 'sel' : ''} onClick={() => setSel(sel === x.n ? null : x.n)}>{x.n}</button>)}{!libres.length && !hecho && <button className="btn" onClick={revisar}>Revisar mi pirámide</button>}</div>
      <p className="aviso" aria-live="polite">{aviso}</p>
      <div className="piramide">{NIVELES.map(([k, l, d]) => (
        <div key={k} role="button" tabIndex={0} aria-label={`Nivel ${l}`} data-k={k} className={sel ? 'lista' : ''}
          onClick={() => { if (sel) { setSitio({ ...sitio, [sel]: k }); setSel(null); setAviso(''); } }} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.click()}>
          <b>{l}</b><small>{d}</small><span>{notas.filter((x) => sitio[x.n] === k).map((x) => <button key={x.n} onClick={(e) => { e.stopPropagation(); const s = { ...sitio }; delete s[x.n]; setSitio(s); }}>{x.n}</button>)}</span>
        </div>))}</div>
    </div>
  );
}

export function Laberinto({ cfg, ganar }: Props) {
  const n = Math.min(15, Math.max(5, cfg.lado));
  const muros = useMemo(() => {
    const abierto = new Set<string>(), visto = new Set([0]), pila = [0];
    while (pila.length) {
      const c = pila[pila.length - 1], x = c % n, y = Math.floor(c / n);
      const v = Object.values(DELTA).map(([dx, dy]) => [x + dx, y + dy]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && !visto.has(b * n + a));
      if (!v.length) { pila.pop(); continue; }
      const [a, b] = uno(v), d = b * n + a;
      abierto.add(c + '-' + d).add(d + '-' + c);
      visto.add(d);
      pila.push(d);
    }
    return abierto;
  }, []);
  const [p, setP] = useState(0);
  const [rastro, setRastro] = useState<number[]>([0]);
  const [hecho, fin] = useVictoria(ganar);
  const puede = (c: number, d: Dir) => { const [dx, dy] = DELTA[d], x = (c % n) + dx, y = Math.floor(c / n) + dy; return x >= 0 && y >= 0 && x < n && y < n && muros.has(`${c}-${y * n + x}`) ? y * n + x : -1; };
  const mover = (d: Dir) => {
    if (hecho) return;
    let c = p;
    const r: number[] = [];
    // Avanza hasta la próxima esquina o cruce, para no tocar la pantalla cien veces.
    for (;;) {
      const s = puede(c, d);
      if (s < 0) break;
      c = s;
      r.push(c);
      const lados: Dir[] = DELTA[d][0] ? ['arriba', 'abajo'] : ['izquierda', 'derecha'];
      if (lados.some((l) => puede(c, l) >= 0) || c === n * n - 1) break;
    }
    if (!r.length) return;
    setP(c);
    setRastro([...rastro, ...r]);
    if (c === n * n - 1) fin();
  };
  const dir = useDireccion(mover);
  let d = '';
  rango(n * n).forEach((c) => { const x = c % n, y = Math.floor(c / n); if (x < n - 1 && !muros.has(`${c}-${c + 1}`)) d += `M${x + 1} ${y}v1`; if (y < n - 1 && !muros.has(`${c}-${c + n}`)) d += `M${x} ${y + 1}h1`; });
  return (
    <div className="laberinto" data-m={import.meta.env.DEV ? [...muros].join() : undefined} data-n={n}>
      <div {...dir}><svg viewBox={`-.1 -.1 ${n + 0.2} ${n + 0.2}`}>
        <polyline points={rastro.map((c) => `${(c % n) + 0.5},${Math.floor(c / n) + 0.5}`).join(' ')} fill="none" stroke="#e8304f" strokeOpacity=".35" strokeWidth=".3" strokeLinejoin="round" strokeLinecap="round" />
        <path d={`M0 0h${n}v${n}h${-n}z${d}`} fill="none" stroke="#7d0019" strokeWidth=".1" strokeLinecap="round" />
        <use href="#i-corazon" x={n - 0.9} y={n - 0.9} width=".8" height=".8" />
        <g style={{ transform: `translate(${p % n}px, ${Math.floor(p / n)}px)`, transition: 'transform .22s ease-out' }}><use href="#i-mariposa" x=".08" y=".08" width=".84" height=".84" /></g>
      </svg></div>
      <Cruceta mover={mover} />
    </div>
  );
}

/** Cada pieza usa bits: 1 arriba, 2 derecha, 4 abajo, 8 izquierda. */
export function Cinta({ ganar }: Props) {
  const n = 5, girar = (b: number, k = 1) => { for (let i = 0; i < k; i++) b = ((b << 1) | (b >> 3)) & 15; return b; };
  const [t, setT] = useState(() => {
    let camino: number[] = [];
    const buscar = (c: number, v: number[]): boolean => {
      if (c === n * n - 1) { camino = v; return v.length >= 11; }
      const x = c % n, y = Math.floor(c / n);
      return barajar([[1, 0], [0, 1], [-1, 0], [0, -1]]).some(([dx, dy]) => { const a = x + dx, b = y + dy, s = b * n + a; return a >= 0 && b >= 0 && a < n && b < n && !v.includes(s) && buscar(s, [...v, s]); });
    };
    buscar(0, [0]);
    const bit = (de: number, a: number) => (a === de + 1 ? 2 : a === de - 1 ? 8 : a === de + n ? 4 : 1);
    return rango(n * n).map((c) => {
      const i = camino.indexOf(c);
      const b = i < 0 ? uno([3, 5, 3]) : (i ? bit(c, camino[i - 1]) : 8) | (i < camino.length - 1 ? bit(c, camino[i + 1]) : 2);
      return { b: girar(b, Math.floor(Math.random() * 4)), g: 0, meta: i < 0 ? -1 : b };
    });
  });
  const [hecho, fin] = useVictoria(ganar, 1200);
  const seguir = (tt: typeof t) => {
    const v: number[] = [];
    let c = 0, desde = 8;
    for (;;) {
      if (v.includes(c) || !(tt[c].b & desde)) return { v, llega: false };
      v.push(c);
      const sale = tt[c].b & ~desde;
      if (c === n * n - 1 && sale === 2) return { v, llega: true };
      const x = c % n, y = Math.floor(c / n);
      if (sale === 1 && y > 0) { c -= n; desde = 4; } else if (sale === 2 && x < n - 1) { c += 1; desde = 8; } else if (sale === 4 && y < n - 1) { c += n; desde = 1; } else if (sale === 8 && x > 0) { c -= 1; desde = 2; } else return { v, llega: false };
    }
  };
  const { v } = seguir(t);
  const tocar = (i: number) => {
    if (hecho) return;
    const q = t.map((x, k) => (k === i ? { ...x, b: girar(x.b), g: x.g + 1 } : x));
    setT(q);
    if (seguir(q).llega) fin();
  };
  return (
    <div className="cinta">
      <Marcador izq="Gira las piezas: la cinta une la estrella con el regalo" />
      <div className="cinta-fila"><Icono id="estrella" /><div className="rejilla" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {t.map((x, i) => {
          let b0 = x.b;
          for (let k = 0; k < x.g % 4; k++) b0 = ((b0 >> 1) | (b0 << 3)) & 15;
          const puntas = [[1, 50, 0], [2, 100, 50], [4, 50, 100], [8, 0, 50]].filter(([k]) => b0 & k);
          return <button key={i} data-b={x.b} data-meta={import.meta.env.DEV ? x.meta : undefined} aria-label={`Pieza ${i + 1}`} className={v.includes(i) ? 'on' : ''} onClick={() => tocar(i)}>
            <svg viewBox="0 0 100 100" style={{ transform: `rotate(${x.g * 90}deg)` }}><path d={`M${puntas[0][1]} ${puntas[0][2]}Q50 50 ${puntas[1][1]} ${puntas[1][2]}`} /></svg></button>;
        })}
      </div><Icono id="regalo" style={{ alignSelf: 'end' }} /></div>
    </div>
  );
}

type Cambio = { tipo: 'falta' | 'otro' | 'color' | 'tamano' | 'giro'; ic?: string; css?: React.CSSProperties };
export function crearDiferencias() {
  const casillas = barajar(rango(20)).slice(0, 16);
  const base = new Map(casillas.map((i) => [i, { ic: uno<string>(ICONOS), rot: Math.random() * 30 - 15, s: 0.82 + Math.random() * 0.25 }]));
  const [falta, otro, color, tamano, giro] = barajar(casillas);
  base.get(color)!.ic = uno<string>(TENIBLES);
  base.get(giro)!.ic = uno<string>(GIRABLES);
  const malas = new Map<number, Cambio>([
    [falta, { tipo: 'falta', css: { opacity: 0 } }],
    [otro, { tipo: 'otro', ic: uno<string>(ICONOS.filter((x) => x !== base.get(otro)!.ic)) }],
    [color, { tipo: 'color', css: { filter: 'hue-rotate(110deg)' } }],
    [tamano, { tipo: 'tamano', css: { scale: '.55' } }],
    [giro, { tipo: 'giro', css: { rotate: '180deg' } }],
  ]);
  return { base, malas };
}
export function Diferencias({ ganar }: Props) {
  const { base, malas } = useMemo(crearDiferencias, []);
  const [ok, setOk] = useState<number[]>([]);
  const [mal, setMal] = useState<string | null>(null);
  const [, fin] = useVictoria(ganar, 900);
  const luego = useLuego();
  const tocar = (i: number, lado: number) => {
    if (ok.includes(i)) return;
    if (!malas.has(i)) { setMal(lado + '-' + i); return luego(() => setMal(null), 400); }
    const o = [...ok, i];
    setOk(o);
    if (o.length === malas.size) fin();
  };
  return (
    <div>
      <Marcador izq="Encuentra las 5 diferencias" der={`${ok.length}/5`} />
      <div className="laminas">{[0, 1].map((lado) => <div key={lado} className="lamina">{rango(20).map((i) => {
        const x = base.get(i), m = lado ? malas.get(i) : undefined;
        return <button key={i} data-x={import.meta.env.DEV && malas.has(i) ? 1 : undefined} aria-label={`Zona ${i + 1}`} className={(ok.includes(i) ? 'ok ' : '') + (mal === lado + '-' + i ? 'tiembla' : '')} onClick={() => tocar(i, lado)}>{x && <Icono id={m?.ic ?? x.ic} style={{ transform: `rotate(${x.rot}deg) scale(${x.s})`, ...m?.css }} />}</button>;
      })}</div>)}</div>
    </div>
  );
}

export function Fusion({ cfg, ganar }: Props) {
  const n = 4, meta = Math.max(16, cfg.meta);
  const sembrar = (g: number[]) => { const l = rango(n * n).filter((i) => !g[i]); if (l.length) g[uno(l)] = Math.random() < 0.85 ? 2 : 4; return g; };
  const nuevo = () => sembrar(sembrar(Array(n * n).fill(0)));
  const [g, setG] = useState(nuevo);
  const [hecho, fin] = useVictoria(ganar, 900);
  const deslizar = (g: number[], d: Dir) => {
    const r = Array(n * n).fill(0);
    for (let k = 0; k < n; k++) {
      const idx = rango(n).map((i) => (d === 'izquierda' ? k * n + i : d === 'derecha' ? k * n + n - 1 - i : d === 'arriba' ? i * n + k : (n - 1 - i) * n + k));
      const v = idx.map((i) => g[i]).filter(Boolean);
      for (let i = 0; i < v.length - 1; i++) if (v[i] === v[i + 1]) { v[i] *= 2; v.splice(i + 1, 1); }
      v.forEach((x, i) => { r[idx[i]] = x; });
    }
    return r as number[];
  };
  const mover = (d: Dir) => {
    if (hecho) return;
    const r = deslizar(g, d);
    if (r.every((x, i) => x === g[i])) return;
    sembrar(r);
    setG(r);
    if (Math.max(...r) >= meta) fin();
  };
  const dir = useDireccion(mover);
  const perdio = !hecho && (['arriba', 'abajo', 'izquierda', 'derecha'] as Dir[]).every((d) => deslizar(g, d).every((x, i) => x === g[i]));
  const nivel = (x: number) => ['gota', 'flor', 'lazo', 'copa', 'capsula', 'frasco', 'mariposa', 'tacon', 'corazon', 'estrella'][Math.min(9, Math.log2(x) - 1)];
  return (
    <div className="fusion">
      <Marcador izq={`Une iguales hasta llegar a ${meta}`} der={`Mejor: ${Math.max(...g)}`} />
      <div className="rejilla" {...dir} style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, touchAction: 'none' }}>{g.map((x, i) => <span key={i + '-' + x} className={x ? 'ficha' : ''} data-v={x || undefined}>{x > 0 && <><Icono id={nivel(x)} /><b>{x}</b></>}</span>)}</div>
      {perdio ? <div className="centro"><p>Sin movimientos. Barajamos y seguimos.</p><button className="btn" onClick={() => setG(nuevo())}>Intentar otra vez</button></div> : <Cruceta mover={mover} />}
    </div>
  );
}

export function Nonograma({ ganar }: Props) {
  const F = ['.##.##.', '#######', '#######', '.#####.', '..###..', '...#...'], w = 7, h = F.length;
  const grupos = (s: string) => s.split(/[^#]+/).filter(Boolean).map((x) => x.length);
  const [g, setG] = useState<number[]>(() => Array(w * h).fill(0));
  const [hecho, fin] = useVictoria(ganar, 1400);
  const fila = (g: number[], y: number) => rango(w).map((x) => (g[y * w + x] === 1 ? '#' : '.')).join('');
  const col = (g: number[], x: number) => rango(h).map((y) => (g[y * w + x] === 1 ? '#' : '.')).join('');
  const pf = F.map(grupos), pc = rango(w).map((x) => grupos(F.map((f) => f[x]).join('')));
  const igual = (a: number[], b: number[]) => a.join() === b.join();
  const tocar = (i: number) => {
    if (hecho) return;
    const q = g.map((x, k) => (k === i ? (x + 1) % 3 : x));
    setG(q);
    if (pf.every((p, y) => igual(p, grupos(fila(q, y)))) && pc.every((p, x) => igual(p, grupos(col(q, x))))) fin();
  };
  return (
    <div className={'nonograma ' + (hecho ? 'hecho' : '')}>
      <p>Los números dicen cuántos cuadros seguidos van pintados en cada fila y columna. Un toque pinta, dos marcan ✕.</p>
      <div className="nono" style={{ gridTemplateColumns: `minmax(0, 1.2fr) repeat(${w}, minmax(0, 1fr))` }}>
        <span />{pc.map((p, x) => <span key={x} className={'num ' + (igual(p, grupos(col(g, x))) ? 'ok' : '')}>{p.map((k, i) => <b key={i}>{k}</b>)}</span>)}
        {rango(h).flatMap((y) => [<span key={'f' + y} className={'num f ' + (igual(pf[y], grupos(fila(g, y))) ? 'ok' : '')}>{pf[y].map((k, i) => <b key={i}>{k}</b>)}</span>,
          ...rango(w).map((x) => { const v = g[y * w + x]; return <button key={y + '-' + x} aria-label={`Fila ${y + 1}, columna ${x + 1}`} className={v === 1 ? 'on' : ''} onClick={() => tocar(y * w + x)}>{v === 2 ? '✕' : ''}</button>; })])}
      </div>
    </div>
  );
}

export function Espinas({ cfg, ganar }: Props) {
  const n = 7, total = Math.min(12, Math.max(3, cfg.espinas));
  const [minas, setMinas] = useState<Set<number> | null>(null);
  const [vistas, setVistas] = useState<Set<number>>(new Set());
  const [marcas, setMarcas] = useState<Set<number>>(new Set());
  const [marcar, setMarcar] = useState(false);
  const [bum, setBum] = useState(false);
  const [hecho, fin] = useVictoria(ganar, 900);
  const vec = (i: number) => { const x = i % n, y = Math.floor(i / n); return rango(9).map((k) => [x + (k % 3) - 1, y + Math.floor(k / 3) - 1]).filter(([a, b]) => a >= 0 && b >= 0 && a < n && b < n && b * n + a !== i).map(([a, b]) => b * n + a); };
  const tocar = (i: number) => {
    if (bum || hecho || vistas.has(i)) return;
    if (marcar) { const m = new Set(marcas); m.has(i) ? m.delete(i) : m.add(i); return setMarcas(m); }
    if (marcas.has(i)) return;
    const m = minas ?? new Set(barajar(rango(n * n).filter((k) => k !== i && !vec(i).includes(k))).slice(0, total));
    if (!minas) setMinas(m);
    if (m.has(i)) return setBum(true);
    const v = new Set(vistas), pila = [i];
    while (pila.length) { const c = pila.pop()!; if (v.has(c)) continue; v.add(c); if (!vec(c).some((k) => m.has(k))) pila.push(...vec(c)); }
    setVistas(v);
    if (v.size === n * n - total) fin();
  };
  return (
    <div className="espinas">
      <Marcador izq={`Descubre las flores, evita ${total} espinas`} der={`Marcas: ${marcas.size}`} />
      <div className="rejilla" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>{rango(n * n).map((i) => {
        const c = minas ? vec(i).filter((k) => minas.has(k)).length : 0, v = vistas.has(i);
        return <button key={i} data-m={import.meta.env.DEV && minas?.has(i) ? 1 : undefined} aria-label={`Casilla ${i + 1}`} className={v ? `v n${c}` : bum && minas?.has(i) ? 'bum' : ''} onClick={() => tocar(i)}>{v ? c || '' : (bum || hecho) && minas?.has(i) ? (hecho ? <Icono id="flor" /> : '🌵') : marcas.has(i) ? <Icono id="lazo" /> : ''}</button>;
      })}</div>
      {bum ? <div className="centro"><p>Auch, una espina. Nuevo jardín.</p><button className="btn" onClick={() => { setMinas(null); setVistas(new Set()); setMarcas(new Set()); setBum(false); setMarcar(false); }}>Intentar otra vez</button></div>
        : <button className={'btn suave ' + (marcar ? 'activo' : '')} aria-pressed={marcar} onClick={() => setMarcar(!marcar)}>{marcar ? 'Marcando con lazo' : 'Descubriendo'} · cambiar</button>}
    </div>
  );
}

export function Alinea({ cfg, ganar }: Props) {
  const n = 6, TIPOS = ['tacon', 'mariposa', 'flor', 'estrella', 'rayo'], meta = Math.max(10, cfg.meta);
  const grupos = (g: number[]) => {
    const s = new Set<number>();
    for (let a = 0; a < n; a++) for (let b = 0; b < n - 2; b++) for (const f of [(k: number) => a * n + b + k, (k: number) => (b + k) * n + a]) if (g[f(0)] >= 0 && g[f(0)] === g[f(1)] && g[f(1)] === g[f(2)]) [0, 1, 2].forEach((k) => s.add(f(k)));
    return s;
  };
  const cambiar = (g: number[], a: number, b: number) => { const r = [...g]; [r[a], r[b]] = [r[b], r[a]]; return r; };
  const hayJugada = (g: number[]) => g.some((_, i) => (i % n < n - 1 && grupos(cambiar(g, i, i + 1)).size) || (i + n < n * n && grupos(cambiar(g, i, i + n)).size));
  const nuevo = () => { for (;;) { const g = rango(n * n).map(() => Math.floor(Math.random() * 5)); if (!grupos(g).size && hayJugada(g)) return g; } };
  const [g, setG] = useState(nuevo);
  const [sel, setSel] = useState<number | null>(null);
  const [pts, setPts] = useState(0);
  const puntos = useRef(0);
  const [ocupado, setOcupado] = useState(false);
  const [hecho, fin] = useVictoria(ganar, 600);
  const luego = useLuego();
  const resolver = (g0: number[]) => {
    const s = grupos(g0);
    if (!s.size) { setOcupado(false); if (puntos.current >= meta) return fin(); if (!hayJugada(g0)) setG(nuevo()); return; }
    puntos.current += s.size;
    setPts(puntos.current);
    const h = g0.map((x, i) => (s.has(i) ? -1 : x));
    setG(h);
    luego(() => {
      const r = [...h];
      for (let x = 0; x < n; x++) { const c = rango(n).map((y) => h[y * n + x]).filter((v) => v >= 0); while (c.length < n) c.unshift(Math.floor(Math.random() * 5)); c.forEach((v, y) => { r[y * n + x] = v; }); }
      setG(r);
      luego(() => resolver(r), 260);
    }, 260);
  };
  const tocar = (i: number) => {
    if (ocupado || hecho) return;
    const junto = sel !== null && (Math.abs(sel - i) === n || (Math.abs(sel - i) === 1 && Math.floor(sel / n) === Math.floor(i / n)));
    if (!junto) return setSel(sel === i ? null : i);
    const r = cambiar(g, sel!, i);
    setSel(null);
    setOcupado(true);
    setG(r);
    if (grupos(r).size) luego(() => resolver(r), 220);
    else luego(() => { setG(g); setOcupado(false); }, 260);
  };
  return (
    <div className="alinea">
      <Marcador izq="Cambia dos vecinos para alinear tres" der={`${Math.min(pts, meta)}/${meta}`} />
      <div className="rejilla" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>{g.map((t, i) => <button key={i} data-t={t} aria-label={TIPOS[t] ?? 'vacío'} className={sel === i ? 'sel' : ''} onClick={() => tocar(i)}>{t >= 0 && <Icono key={t} id={TIPOS[t]} />}</button>)}</div>
    </div>
  );
}
