import { useEffect, useMemo, useRef, useState } from 'react';
import { Icono } from '../iconos';
import { barajar, Cruceta, DELTA, Marcador, rango, uno, useBucle, useDireccion, useLuego, useTecla, useVictoria, type Dir, type Props } from './base';

export function Estrellas({ ganar }: Props) {
  // Puntos sobre un corazón.
  const N = 16;
  const pts = useMemo(() => {
    // Se reparte por longitud de trazo: con ángulos iguales las puntas quedarían amontonadas.
    const c = rango(721).map((i) => { const t = (i / 720) * Math.PI * 2; return [50 + 2.35 * 16 * Math.sin(t) ** 3, 46 - 2.35 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]; });
    const l = [0];
    for (let i = 1; i < c.length; i++) l.push(l[i - 1] + Math.hypot(c[i][0] - c[i - 1][0], c[i][1] - c[i - 1][1]));
    return rango(N).map((k) => c[l.findIndex((x) => x >= (l[720] * k) / N)]);
  }, []);
  const senuelos = useMemo(() => rango(9).map(() => [8 + Math.random() * 84, 6 + Math.random() * 86]).filter(([x, y]) => pts.every(([a, b]) => Math.hypot(a - x, b - y) > 11)), []);
  const [k, setK] = useState(0);
  const [mal, setMal] = useState(false);
  const [hecho, fin] = useVictoria(ganar, 1500);
  const luego = useLuego();
  const tocar = (i: number) => {
    if (hecho) return;
    if (i === k) { setK(k + 1); if (k + 1 === N) fin(); }
    else if (i > k) { setMal(true); luego(() => setMal(false), 400); }
  };
  return (
    <div>
      <Marcador izq="Une las estrellas en orden" der={`${k}/${N}`} />
      <svg viewBox="0 0 100 96" className={'noche ' + (mal ? 'tiembla' : '')}>
        {senuelos.map(([x, y], i) => <circle key={i} cx={x} cy={y} r=".7" fill="#fff" opacity=".5" />)}
        <path d={(k ? 'M' : '') + pts.slice(0, k).map((p) => p.join(' ')).join('L') + (hecho ? 'Z' : '')} fill={hecho ? '#e8304f' : 'none'} stroke="#f6d794" strokeWidth=".8" strokeLinejoin="round" style={{ transition: 'fill .8s' }} />
        {pts.map(([x, y], i) => <g key={i} role="button" aria-label={`Estrella ${i + 1}`} tabIndex={0} onClick={() => tocar(i)} onKeyDown={(e) => e.key === 'Enter' && tocar(i)} style={{ cursor: 'pointer' }}>
          <circle cx={x} cy={y} r="5.600" fill="transparent" /><use href="#i-estrella" x={x - 3.4} y={y - 3.4} width="6.800" height="6.800" opacity={i < k ? 1 : 0.75} />{!hecho && i >= k && <text x={x + 3} y={y - 2.6} fontSize="4.400" fill="#fff" fontWeight="700">{i + 1}</text>}</g>)}
      </svg>
    </div>
  );
}

let audio: AudioContext | null = null;
/** iOS solo permite sonido si se activa dentro de un toque. */
function activarSonido() { try { audio ??= new AudioContext(); void audio.resume(); } catch { /* sin sonido */ } }
function tono(hz: number) {
  try {
    audio ??= new AudioContext();
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime;
    o.type = 'triangle';
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + 0.46);
  } catch { /* sin sonido se juega igual */ }
}
export function Simon({ cfg, ganar }: Props) {
  const meta = Math.min(12, Math.max(3, cfg.largo));
  const BOT = [['tacon', 262], ['mariposa', 330], ['capsula', 392], ['rayo', 523]] as const;
  const sec = useMemo(() => rango(meta).map(() => Math.floor(Math.random() * 4)), []);
  const [nivel, setNivel] = useState(0);
  const [paso, setPaso] = useState(0);
  const [luz, setLuz] = useState(-1);
  const [turno, setTurno] = useState(false);
  const [txt, setTxt] = useState('');
  const [hecho, fin] = useVictoria(ganar);
  const luego = useLuego();
  const brillar = (i: number) => { setLuz(i); tono(BOT[i][1]); luego(() => setLuz(-1), 330); };
  const mostrar = (n: number) => {
    setNivel(n); setTurno(false); setPaso(0); setTxt('Mira y escucha');
    rango(n).forEach((i) => luego(() => brillar(sec[i]), 600 + i * 620));
    luego(() => { setTurno(true); setTxt('Tu turno'); }, 650 + n * 620);
  };
  const tocar = (i: number) => {
    if (!turno || hecho) return;
    brillar(i);
    if (i !== sec[paso]) { setTurno(false); setTxt('Casi. Mira otra vez'); return luego(() => mostrar(nivel), 900); }
    if (paso + 1 < nivel) return setPaso(paso + 1);
    if (nivel === meta) return fin();
    setTurno(false);
    luego(() => mostrar(nivel + 1), 700);
  };
  return (
    <div className="simon">
      <Marcador izq={txt || 'Repite la secuencia de luces'} der={nivel ? `Secuencia: ${nivel}/${meta}` : ''} />
      <div data-s={import.meta.env.DEV ? sec.slice(0, nivel).join('') : undefined} data-turno={turno ? 1 : undefined}>{BOT.map(([id], i) => <button key={id} aria-label={id} className={`s${i} ` + (luz === i ? 'luz' : '')} onClick={() => tocar(i)}><Icono id={id} /></button>)}</div>
      {!nivel && <button className="btn" onClick={() => { activarSonido(); mostrar(1); }}>Empezar</button>}
    </div>
  );
}

export function Atrapa({ cfg, ganar }: Props) {
  const meta = Math.max(5, cfg.meta);
  const est = useRef({ x: 50, obj: [] as { id: number; x: number; y: number; v: number; t: string }[], prox: 0, id: 0, n: 0 });
  const [, pintar] = useState(0);
  const [hecho, fin] = useVictoria(ganar, 500);
  const caja = useRef<HTMLDivElement>(null);
  useBucle(!hecho, (dt) => {
    const e = est.current;
    e.prox -= dt;
    if (e.prox <= 0) { e.prox = 0.62; e.obj.push({ id: e.id++, x: 8 + Math.random() * 84, y: -8, v: 26 + Math.random() * 16, t: Math.random() < 0.22 ? 'rayo' : uno(['corazon', 'gota', 'flor', 'estrella']) }); }
    e.obj = e.obj.filter((o) => {
      o.y += o.v * dt;
      if (o.y > 80 && o.y < 92 && Math.abs(o.x - e.x) < 12) { e.n = Math.max(0, e.n + (o.t === 'rayo' ? -2 : 1)); return false; }
      return o.y < 104;
    });
    if (e.n >= meta) fin();
    pintar((k) => k + 1);
  });
  const mover = (ev: React.PointerEvent) => { const r = caja.current!.getBoundingClientRect(); est.current.x = Math.min(94, Math.max(6, ((ev.clientX - r.left) / r.width) * 100)); };
  useTecla((t) => { if (t === 'ArrowLeft') est.current.x = Math.max(6, est.current.x - 8); if (t === 'ArrowRight') est.current.x = Math.min(94, est.current.x + 8); });
  return (
    <div>
      <Marcador izq="Mueve el regalo. Los rayos restan dos" der={`${est.current.n}/${meta}`} />
      <div className="noche campo" ref={caja} onPointerMove={mover} onPointerDown={mover} style={{ touchAction: 'none' }}>
        {est.current.obj.map((o) => <span key={o.id} data-o={o.t} data-x={o.x} style={{ left: `${o.x}%`, top: `${o.y}%` }}><Icono id={o.t} /></span>)}
        <span className="cesta" style={{ left: `${est.current.x}%`, top: '88%' }}><Icono id="regalo" /></span>
      </div>
    </div>
  );
}

export function Raspa({ ganar }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [pct, setPct] = useState(0);
  const [hecho, fin] = useVictoria(ganar, 1300);
  const antes = useRef<[number, number] | null>(null);
  const premios = useMemo(() => barajar(['corazon', 'corazon', 'corazon', 'tacon', 'mariposa', 'estrella']), []);
  useEffect(() => {
    const c = ref.current!, g = c.getContext('2d')!;
    const d = g.createLinearGradient(0, 0, 600, 400);
    ['#b98537', '#f8e2ac', '#d9a650', '#fff0c8', '#b98537'].forEach((x, i) => d.addColorStop(i / 4, x));
    g.fillStyle = d;
    g.fillRect(0, 0, 600, 400);
    g.fillStyle = 'rgba(125,0,25,.55)';
    g.font = '600 34px "Bodoni Moda Variable", serif';
    g.textAlign = 'center';
    for (let y = 60; y < 400; y += 70) for (let x = (y / 70) % 2 ? 100 : 180; x < 640; x += 200) g.fillText('raspa', x, y);
  }, []);
  const raspar = (e: React.PointerEvent) => {
    if (!antes.current || hecho) return;
    const c = ref.current!, r = c.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 600, y = ((e.clientY - r.top) / r.height) * 400, g = c.getContext('2d', { willReadFrequently: true })!;
    g.globalCompositeOperation = 'destination-out';
    g.lineWidth = 62;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(...antes.current);
    g.lineTo(x, y);
    g.stroke();
    antes.current = [x, y];
  };
  const medir = () => {
    antes.current = null;
    const d = ref.current!.getContext('2d')!.getImageData(0, 0, 600, 400).data;
    let v = 0, t = 0;
    for (let i = 3; i < d.length; i += 4 * 97) { t++; if (d[i] < 40) v++; }
    const p = Math.round((v / t) * 100);
    setPct(p);
    if (p >= 62) fin();
  };
  return (
    <div>
      <Marcador izq="Raspa con el dedo: hay tres corazones escondidos" der={`${Math.min(100, Math.round(pct / 0.62))}%`} />
      <div className="raspa"><div>{premios.map((p, i) => <span key={i}><Icono id={p} /></span>)}</div>
        <canvas ref={ref} width={600} height={400} className={hecho ? 'fuera' : ''} style={{ touchAction: 'none' }} onPointerDown={(e) => { const r = e.currentTarget.getBoundingClientRect(); e.currentTarget.setPointerCapture(e.pointerId); antes.current = [((e.clientX - r.left) / r.width) * 600, ((e.clientY - r.top) / r.height) * 400]; raspar(e); }} onPointerMove={raspar} onPointerUp={medir} onPointerCancel={medir} /></div>
    </div>
  );
}

export function Mariposa({ cfg, ganar }: Props) {
  const meta = Math.max(5, cfg.meta);
  const [en, setEn] = useState<{ i: number; k: number; mala: boolean } | null>(null);
  const [n, setN] = useState(0);
  const [hecho, fin] = useVictoria(ganar, 500);
  useEffect(() => {
    if (hecho) return;
    let k = 0;
    const id = setInterval(() => setEn((a) => ({ i: uno(rango(9).filter((x) => x !== a?.i)), k: ++k, mala: Math.random() < 0.2 })), 950);
    return () => clearInterval(id);
  }, [hecho]);
  const tocar = (i: number) => {
    if (hecho || en?.i !== i) return;
    const s = Math.max(0, n + (en.mala ? -1 : 1));
    setN(s);
    setEn(null);
    if (s >= meta) fin();
  };
  return (
    <div>
      <Marcador izq="Atrapa mariposas. Deja pasar los rayos" der={`${n}/${meta}`} />
      <div className="prado">{rango(9).map((i) => <button key={i} aria-label={`Cajón ${i + 1}`} data-x={en?.i === i && !en.mala ? 1 : undefined} onPointerDown={() => tocar(i)} onKeyDown={(e) => e.key === 'Enter' && tocar(i)}>{en?.i === i && <Icono key={en.k} id={en.mala ? 'rayo' : 'mariposa'} />}</button>)}</div>
    </div>
  );
}

export function Mezcla({ cfg, ganar }: Props) {
  const rondas = Math.min(5, Math.max(1, cfg.rondas));
  const E = [['Rosa', [232, 48, 96]], ['Ámbar', [244, 178, 66]], ['Violeta', [98, 70, 214]]] as const;
  const color = (v: number[]) => { const t = v[0] + v[1] + v[2] || 1; return [0, 1, 2].map((c) => Math.round(E.reduce((s, [, rgb], i) => s + (rgb[c] * v[i]) / t, 0))); };
  const nueva = () => { for (;;) { const v = rango(3).map(() => Math.floor(Math.random() * 5) * 25); const t = v[0] + v[1] + v[2]; if (t && Math.max(...v) / t < 0.85) return v; } };
  const [r, setR] = useState(0);
  const [meta, setMeta] = useState(nueva);
  const [v, setV] = useState([50, 50, 50]);
  const [hecho, fin] = useVictoria(ganar, 900);
  const luego = useLuego();
  const a = color(meta), b = color(v), vacio = !(v[0] + v[1] + v[2]);
  const pct = vacio ? 0 : Math.max(0, Math.round(100 - Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) / 1.6));
  const [listo, setListo] = useState(false);
  const entregar = () => {
    if (pct < 92) return;
    if (r + 1 >= rondas) return fin();
    setListo(true);
    luego(() => { setR(r + 1); setMeta(nueva()); setV([50, 50, 50]); setListo(false); }, 700);
  };
  const css = (c: number[]) => `rgb(${c.join()})`;
  return (
    <div className="mezcla">
      <Marcador izq="Iguala el color de la esencia" der={`Mezcla ${Math.min(r + 1, rondas)} de ${rondas}`} />
      <div className="probetas" data-meta={import.meta.env.DEV ? meta.join() : undefined}><figure><i style={{ background: css(a) }} /><figcaption>La meta</figcaption></figure><b className={pct >= 92 ? 'ok' : ''}>{pct}%</b><figure><i style={{ background: vacio ? '#fff' : css(b) }} /><figcaption>La tuya</figcaption></figure></div>
      {E.map(([n, rgb], i) => <label key={n}><span>{n}</span><input type="range" min="0" max="100" value={v[i]} style={{ accentColor: css([...rgb]) }} onChange={(e) => setV(v.map((x, k) => (k === i ? +e.target.value : x)))} /></label>)}
      <button className="btn" disabled={pct < 92 || hecho || listo} onClick={entregar}>{pct >= 92 ? 'Embotellar' : 'Llega a 92% para embotellar'}</button>
    </div>
  );
}

export function Torre({ cfg, ganar }: Props) {
  const meta = Math.min(20, Math.max(4, cfg.pisos));
  const [pisos, setPisos] = useState([{ x: 25, w: 50 }]);
  const [perdio, setPerdio] = useState(false);
  const [hecho, fin] = useVictoria(ganar, 1100);
  const mov = useRef({ x: 0, d: 1 });
  const [, pintar] = useState(0);
  const tope = pisos[pisos.length - 1];
  useBucle(!hecho && !perdio, (dt) => { const m = mov.current; m.x += m.d * dt * (38 + pisos.length * 4); if (m.x > 100 - tope.w) { m.x = 100 - tope.w; m.d = -1; } if (m.x < 0) { m.x = 0; m.d = 1; } pintar((k) => k + 1); });
  const soltar = () => {
    if (hecho || perdio) return;
    const x = mov.current.x, a = Math.max(x, tope.x), b = Math.min(x + tope.w, tope.x + tope.w);
    if (b - a < 3) return setPerdio(true);
    const justo = Math.abs(x - tope.x) < 2.2, p = [...pisos, justo ? tope : { x: a, w: b - a }];
    setPisos(p);
    mov.current = { x: p.length % 2 ? 0 : 100 - p[p.length - 1].w, d: p.length % 2 ? 1 : -1 };
    if (p.length > meta) fin();
  };
  useTecla((t, e) => { if (t === ' ') { e.preventDefault(); soltar(); } });
  const alto = 100 / (meta + 3);
  return (
    <div>
      <Marcador izq="Toca para soltar cada caja" der={`${pisos.length - 1}/${meta}`} />
      <button className="noche torre" aria-label="Soltar caja" onPointerDown={soltar} data-mov={mov.current.x} data-tope={tope.x}>
        {pisos.map((p, i) => <i key={i} style={{ left: `${p.x}%`, width: `${p.w}%`, bottom: `${i * alto}%`, height: `${alto}%` }} />)}
        {!hecho && !perdio && <i className="vuela" style={{ left: `${mov.current.x}%`, width: `${tope.w}%`, bottom: `${pisos.length * alto}%`, height: `${alto}%` }} />}
      </button>
      {perdio && <div className="centro"><p>Se cayó la pila. Otra vez, con calma.</p><button className="btn" onClick={() => { setPisos([{ x: 25, w: 50 }]); mov.current = { x: 0, d: 1 }; setPerdio(false); }}>Intentar otra vez</button></div>}
    </div>
  );
}

export function Estela({ cfg, ganar }: Props) {
  const n = 12, meta = Math.max(3, cfg.meta);
  const inicio = () => ({ c: [[5, 6], [4, 6], [3, 6]], d: 'derecha' as Dir, prox: 'derecha' as Dir, f: [9, 6], n: 0 });
  const e = useRef(inicio());
  const [jugando, setJugando] = useState(false);
  const [choque, setChoque] = useState(false);
  const [, pintar] = useState(0);
  const [hecho, fin] = useVictoria(ganar, 600);
  const t = useRef(0);
  useBucle(jugando && !hecho, (dt) => {
    t.current += dt;
    if (t.current < 0.2) return;
    t.current = 0;
    const s = e.current, [dx, dy] = DELTA[(s.d = s.prox)], h = [(s.c[0][0] + dx + n) % n, (s.c[0][1] + dy + n) % n];
    if (s.c.some(([x, y]) => x === h[0] && y === h[1])) { setJugando(false); setChoque(true); return; }
    s.c.unshift(h);
    if (h[0] === s.f[0] && h[1] === s.f[1]) {
      s.n++;
      if (s.n >= meta) fin();
      do { s.f = [Math.floor(Math.random() * n), Math.floor(Math.random() * n)]; } while (s.c.some(([x, y]) => x === s.f[0] && y === s.f[1]));
    } else s.c.pop();
    pintar((k) => k + 1);
  });
  const mover = (d: Dir) => {
    const s = e.current;
    if (DELTA[d][0] + DELTA[s.d][0] === 0 && DELTA[d][1] + DELTA[s.d][1] === 0) return;
    s.prox = d;
    if (!jugando && !choque && !hecho) setJugando(true);
  };
  const dir = useDireccion(mover);
  const s = e.current;
  return (
    <div className="laberinto">
      <Marcador izq={jugando ? 'Los bordes se conectan' : 'Muévete para empezar'} der={`Corazones: ${s.n}/${meta}`} />
      <div {...dir} data-c={JSON.stringify(s.c)} data-f={s.f.join()}><svg viewBox={`0 0 ${n} ${n}`} className="noche">
        {s.c.map(([x, y], i) => i ? <circle key={i} cx={x + 0.5} cy={y + 0.5} r={Math.max(0.2, 0.42 - i * 0.012)} fill="#f6d794" opacity={Math.max(0.35, 1 - i * 0.04)} /> : <use key={i} href="#i-mariposa" x={x - 0.15} y={y - 0.15} width="1.300" height="1.300" />)}
        <use href="#i-corazon" x={s.f[0]} y={s.f[1]} width="1" height="1" />
      </svg></div>
      {choque ? <div className="centro"><p>Te cruzaste con tu propia estela.</p><button className="btn" onClick={() => { e.current = inicio(); setChoque(false); }}>Intentar otra vez</button></div> : <Cruceta mover={mover} />}
    </div>
  );
}

export function Brindis({ cfg, ganar }: Props) {
  const meta = Math.min(10, Math.max(3, cfg.brindis));
  const a = useRef(0);
  const t = useRef(0);
  const [n, setN] = useState(0);
  const [centro, setCentro] = useState(50);
  const [txt, setTxt] = useState('Toca cuando la estrella cruce la zona dorada');
  const [, pintar] = useState(0);
  const [hecho, fin] = useVictoria(ganar, 900);
  const ancho = 24 - n * 1.6;
  useBucle(!hecho, (dt) => { t.current += dt * (0.5 + n * 0.07); a.current = 50 - 50 * Math.cos(t.current * Math.PI * 1.15); pintar((k) => k + 1); });
  const tocar = () => {
    if (hecho) return;
    if (Math.abs(a.current - centro) > ancho / 2 + 1) return setTxt('Uy, casi. Respira y va de nuevo');
    setTxt(uno(['¡Salud!', '¡Chin chin!', '¡Por nosotros!']));
    setN(n + 1);
    if (n + 1 >= meta) return fin();
    setCentro(18 + Math.random() * 64);
  };
  useTecla((k, e) => { if (k === ' ') { e.preventDefault(); tocar(); } });
  return (
    <div className="brindis">
      <Marcador izq={txt} der={`${n}/${meta}`} />
      <div className="copas"><Icono id="copa" style={{ transform: `rotate(${8 + n * 2}deg)` }} /><Icono id="copa" style={{ transform: `scaleX(-1) rotate(${8 + n * 2}deg)` }} /></div>
      <div className="barra" data-a={a.current} data-centro={centro}><i style={{ left: `${centro - ancho / 2}%`, width: `${ancho}%` }} /><span style={{ left: `${a.current}%` }}><Icono id="estrella" /></span></div>
      <button className="btn" onPointerDown={tocar}>¡Brindar!</button>
    </div>
  );
}
