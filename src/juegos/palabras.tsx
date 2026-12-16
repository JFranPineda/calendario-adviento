import { useMemo, useState } from 'react';
import { barajar, limpiar, Marcador, pares, rango, soloLetras, Teclado, uno, useLuego, useTecla, useVictoria, type Props } from './base';
import { Icono } from '../iconos';

export function Trivia({ cfg, ganar, preguntas }: Props) {
  const [cola, setCola] = useState(() => barajar(preguntas).slice(0, Math.max(1, cfg.cantidad)));
  const total = useMemo(() => cola.length, []);
  const [bien, setBien] = useState(0);
  const [elegida, setElegida] = useState<number | null>(null);
  const [hecho, fin] = useVictoria(ganar, 200);
  const p = cola[0];
  if (!p) return <div className="centro"><p>Todavía no hay preguntas activas para este día.</p><button className="btn" onClick={fin}>Continuar</button></div>;
  const acierto = elegida === p.correcta;
  const seguir = () => {
    if (acierto && bien + 1 >= total) return fin();
    if (acierto) setBien(bien + 1);
    setCola(acierto ? cola.slice(1) : [...cola.slice(1), p]);
    setElegida(null);
  };
  return (
    <div className="trivia">
      <Marcador izq={`Aciertos: ${bien + (acierto ? 1 : 0)}`} der={`Meta: ${total}`} />
      <h3>{p.texto}</h3>
      <div className="opciones">
        {p.opciones.map((o, i) => (
          <button key={i} disabled={elegida !== null} onClick={() => setElegida(i)}
            className={elegida === null ? '' : i === p.correcta ? 'si' : i === elegida ? 'no' : 'gris'}>{o}</button>
        ))}
      </div>
      <div className="explica" aria-live="polite">
        {elegida !== null && <>
          <p><strong>{acierto ? 'Correcto.' : 'Casi. Esta pregunta vuelve al final.'}</strong> {p.explicacion}</p>
          <button className="btn" disabled={hecho} onClick={seguir} autoFocus>{acierto && bien + 1 >= total ? 'Ver mi sorpresa' : 'Siguiente'}</button>
        </>}
      </div>
    </div>
  );
}

export function Palabra({ cfg, ganar }: Props) {
  const meta = soloLetras(cfg.palabra) || 'NARDO';
  const [filas, setFilas] = useState<string[]>([]);
  const [act, setAct] = useState('');
  const [hecho, fin] = useVictoria(ganar, 1300);
  const perdio = !hecho && filas.length >= 6;
  const pintar = (w: string) => {
    const r = Array(meta.length).fill('gris'), resto = [...meta];
    [...w].forEach((l, i) => { if (l === meta[i]) { r[i] = 'verde'; resto[i] = ''; } });
    [...w].forEach((l, i) => { const k = resto.indexOf(l); if (r[i] !== 'verde' && k >= 0) { r[i] = 'ambar'; resto[k] = ''; } });
    return r as string[];
  };
  const teclas: Record<string, string> = {};
  filas.forEach((w) => pintar(w).forEach((c, i) => { if (c === 'verde' || (c === 'ambar' && teclas[w[i]] !== 'verde') || !teclas[w[i]]) teclas[w[i]] = c; }));
  const pulsar = (t: string) => {
    if (hecho || perdio) return;
    if (t === 'Enter') {
      if (act.length !== meta.length) return;
      setFilas([...filas, act]);
      setAct('');
      if (act === meta) fin();
    } else if (t === 'Backspace') setAct(act.slice(0, -1));
    else { const l = soloLetras(t); if (t.length === 1 && l && act.length < meta.length) setAct(act + l); }
  };
  useTecla((t, e) => { if (t === 'Enter') e.preventDefault(); pulsar(t); });
  return (
    <div className="palabra">
      <p><strong>Pista:</strong> {cfg.pista} ({meta.length} letras)</p>
      <div className="rejilla" style={{ gridTemplateColumns: `repeat(${meta.length}, minmax(0, 1fr))`, maxWidth: `calc(${meta.length} * min(54px, 7dvh))` }}>
        {rango(6).flatMap((f) => {
          const w = filas[f] ?? (f === filas.length ? act : ''), c = filas[f] ? pintar(filas[f]) : [];
          return rango(meta.length).map((i) => <span key={f + '-' + i} className={'celda ' + (c[i] ?? (w[i] ? 'llena' : ''))} style={{ transitionDelay: `${i * 90}ms` }}>{w[i]}</span>);
        })}
      </div>
      {perdio
        ? <div className="centro"><p>Se acabaron los intentos. Ya tienes pistas, va de nuevo.</p><button className="btn" onClick={() => setFilas([])}>Intentar otra vez</button></div>
        : <Teclado pulsar={pulsar} estado={teclas} enviar />}
    </div>
  );
}

export function armarSopa(palabras: string[]) {
  const dirs = [[1, 0], [0, 1], [1, 1], [1, -1]];
  for (let n = Math.max(9, ...palabras.map((p) => p.length + 1)); ; n++) {
    for (let intento = 0; intento < 60; intento++) {
      const g: string[] = Array(n * n).fill('');
      const todo = [...palabras].sort((a, b) => b.length - a.length).every((p) => {
        for (let k = 0; k < 150; k++) {
          const [dx, dy] = uno(dirs), x = Math.floor(Math.random() * n), y = Math.floor(Math.random() * n);
          const fx = x + dx * (p.length - 1), fy = y + dy * (p.length - 1);
          if (fx >= n || fy >= n || fy < 0) continue;
          const cel = [...p].map((_, i) => (y + dy * i) * n + x + dx * i);
          if (cel.every((c, i) => !g[c] || g[c] === p[i])) { cel.forEach((c, i) => { g[c] = p[i]; }); return true; }
        }
        return false;
      });
      if (todo) return { n, g: g.map((l) => l || uno([...'ABCDEFGHIJLMNOPRSTUVZ'])) };
    }
  }
}
export function Sopa({ cfg, ganar }: Props) {
  const palabras = useMemo(() => [...new Set((cfg.palabras as string[]).map(soloLetras).filter((p) => p.length > 1))], []);
  const { n, g } = useMemo(() => armarSopa(palabras), []);
  const [ini, setIni] = useState<number | null>(null);
  const [halladas, setHalladas] = useState<Record<string, number[]>>({});
  const [, fin] = useVictoria(ganar);
  const tocar = (c: number) => {
    if (ini === null) return setIni(c);
    setIni(null);
    const [x0, y0, x1, y1] = [ini % n, Math.floor(ini / n), c % n, Math.floor(c / n)];
    const largo = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), dx = Math.sign(x1 - x0), dy = Math.sign(y1 - y0);
    if (!largo || (x1 - x0 !== dx * largo) || (y1 - y0 !== dy * largo)) return c !== ini ? setIni(c) : undefined;
    const cel = rango(largo + 1).map((i) => (y0 + dy * i) * n + x0 + dx * i), w = cel.map((k) => g[k]).join('');
    const hallada = palabras.find((p) => p === w || p === [...w].reverse().join(''));
    if (!hallada || halladas[hallada]) return;
    const h = { ...halladas, [hallada]: cel };
    setHalladas(h);
    if (Object.keys(h).length === palabras.length) fin();
  };
  const marcadas = new Set(Object.values(halladas).flat());
  return (
    <div className="sopa">
      <div className="rejilla" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {g.map((l, i) => <button key={i} className={'celda ' + (marcadas.has(i) ? 'verde' : '') + (ini === i ? ' sel' : '')} onClick={() => tocar(i)}>{l}</button>)}
      </div>
      <p className="fichas">{palabras.map((p) => <span key={p} className={halladas[p] ? 'lista' : ''}>{p}</span>)}</p>
    </div>
  );
}

export function Anagrama({ cfg, ganar }: Props) {
  const lista = useMemo(() => pares(cfg.palabras), []);
  const [i, setI] = useState(0);
  const mezclar = (w: string) => { let m = barajar([...w]); for (let k = 0; k < 20 && m.join('') === w; k++) m = barajar([...w]); return m; };
  const [letras, setLetras] = useState(() => mezclar(lista[0].palabra));
  const [orden, setOrden] = useState<number[]>([]);
  const [mal, setMal] = useState(false);
  const [hecho, fin] = useVictoria(ganar);
  const luego = useLuego();
  const p = lista[i];
  const poner = (k: number) => {
    if (hecho || mal || orden.length >= p.palabra.length) return;
    const o = [...orden, k];
    setOrden(o);
    if (o.length < p.palabra.length) return;
    if (o.map((x) => letras[x]).join('') !== p.palabra) { setMal(true); luego(() => { setMal(false); setOrden([]); }, 650); }
    else if (i + 1 === lista.length) fin();
    else luego(() => { setI(i + 1); setLetras(mezclar(lista[i + 1].palabra)); setOrden([]); }, 750);
  };
  return (
    <div className="anagrama">
      <Marcador izq={`Palabra ${i + 1} de ${lista.length}`} />
      <p><strong>Pista:</strong> {p.pista}</p>
      <div className={'linea ' + (mal ? 'tiembla' : '')}>{[...p.palabra].map((_, k) => <button key={k} className={'celda ' + (orden[k] !== undefined ? 'llena' : '')} aria-label="Quitar letra" onClick={() => orden[k] !== undefined && !mal && setOrden(orden.filter((_, z) => z !== k))}>{orden[k] !== undefined ? letras[orden[k]] : ''}</button>)}</div>
      <div className="linea">{letras.map((l, k) => <button key={k} className="celda rosa" disabled={orden.includes(k)} onClick={() => poner(k)}>{l}</button>)}</div>
    </div>
  );
}

export function Ahorcado({ cfg, ganar }: Props) {
  const meta = limpiar(cfg.palabra), letras = new Set(soloLetras(meta));
  const [usadas, setUsadas] = useState<string[]>([]);
  const [hecho, fin] = useVictoria(ganar, 1000);
  const fallos = usadas.filter((l) => !letras.has(l)).length, MAX = 7, perdio = fallos >= MAX;
  const pulsar = (t: string) => {
    const l = t.length === 1 ? soloLetras(t) : '';
    if (!l || hecho || perdio || usadas.includes(l)) return;
    const u = [...usadas, l];
    setUsadas(u);
    if ([...letras].every((x) => u.includes(x))) fin();
  };
  useTecla(pulsar);
  return (
    <div className="ahorcado">
      <div className="frasco-nivel" aria-label={`Quedan ${MAX - fallos} gotas`}><i style={{ height: `${((MAX - fallos) / MAX) * 100}%` }} /></div>
      <p><strong>Pista:</strong> {cfg.pista}</p>
      <div className="linea">{[...meta].map((l, i) => /[A-ZÑ]/.test(l) ? <span key={i} className={'celda ' + (usadas.includes(l) ? 'verde' : '')}>{usadas.includes(l) ? l : ''}</span> : <span key={i} className="hueco">{l}</span>)}</div>
      {perdio ? <div className="centro"><p>El frasco se vació. Lo llenamos otra vez.</p><button className="btn" onClick={() => setUsadas([])}>Intentar otra vez</button></div>
        : <Teclado pulsar={pulsar} estado={Object.fromEntries(usadas.map((l) => [l, letras.has(l) ? 'verde' : 'gris']))} />}
    </div>
  );
}

/** Letras que se regalan al empezar: un tercio, pero nunca todas. */
export const letrasReveladas = (letras: string[]) => barajar(letras).slice(0, Math.min(letras.length - 1, Math.ceil(letras.length * 0.3)));

export function Mensaje({ cfg, ganar }: Props) {
  const meta = limpiar(cfg.mensaje);
  const letras = useMemo(() => [...new Set(soloLetras(meta))], []);
  const clave = useMemo(() => { const n = barajar(rango(letras.length)); return Object.fromEntries(letras.map((l, i) => [l, n[i] + 1])); }, []);
  const [puestas, setPuestas] = useState<string[]>(() => letrasReveladas(letras));
  const [sel, setSel] = useState<string | null>(() => letras.find((l) => !puestas.includes(l)) ?? null);
  const [mal, setMal] = useState(false);
  const [, fin] = useVictoria(ganar, 1400);
  const luego = useLuego();
  const pulsar = (t: string) => {
    const l = t.length === 1 ? soloLetras(t) : '';
    if (!l || !sel) return;
    if (l !== sel) { setMal(true); return luego(() => setMal(false), 450); }
    const p = [...puestas, l];
    setPuestas(p);
    setSel(letras.find((x) => !p.includes(x)) ?? null);
    if (letras.every((x) => p.includes(x))) fin();
  };
  useTecla(pulsar);
  return (
    <div className="mensaje">
      <div className={'cifrado ' + (mal ? 'tiembla' : '')}>
        {meta.split(/\s+/).map((w, i) => <span key={i} className="palabra-c">{[...w].map((l, j) => /[A-ZÑ]/.test(l)
          ? <button key={j} className={(sel === l ? 'sel ' : '') + (puestas.includes(l) ? 'lista' : '')} onClick={() => !puestas.includes(l) && setSel(l)}><b>{puestas.includes(l) ? l : ''}</b><small>{clave[l]}</small></button>
          : <b key={j} className="hueco">{l}</b>)}</span>)}
      </div>
      <Teclado pulsar={pulsar} estado={Object.fromEntries(puestas.map((l) => [l, 'verde']))} />
    </div>
  );
}

export function Acrostico({ cfg, ganar }: Props) {
  const filas = useMemo(() => pares(cfg.filas), []);
  const [txt, setTxt] = useState<string[]>(() => filas.map((p) => p.palabra[0]));
  const [sel, setSel] = useState(0);
  const [, fin] = useVictoria(ganar, 1400);
  const ancho = Math.max(...filas.map((p) => p.palabra.length));
  const pulsar = (t: string) => {
    const w = filas[sel].palabra, v = txt[sel];
    if (v === w) return;
    const l = t.length === 1 ? soloLetras(t) : '';
    // Con la fila llena y equivocada, la siguiente letra empieza de nuevo.
    const nuevo = t === 'Backspace' ? v.slice(0, Math.max(1, v.length - 1)) : l ? (v.length === w.length ? w[0] : v) + l : v;
    if (nuevo === v) return;
    const q = txt.map((x, k) => (k === sel ? nuevo : x));
    setTxt(q);
    if (nuevo !== w) return;
    const falta = filas.findIndex((p, k) => q[k] !== p.palabra);
    if (falta < 0) fin(); else setSel(falta);
  };
  useTecla(pulsar);
  return (
    <div className="acrostico">
      {filas.map((p, i) => {
        const listo = txt[i] === p.palabra, mal = txt[i].length === p.palabra.length && !listo;
        return (
          <button key={i} className={(listo ? 'lista' : mal ? 'mal' : '') + (sel === i && !listo ? ' sel' : '')} aria-pressed={sel === i} onClick={() => setSel(i)}>
            <span>{p.pista}</span>
            <span className="casillas" style={{ gridTemplateColumns: `repeat(${ancho}, minmax(0, 1fr))` }}>{[...p.palabra].map((_, k) => <i key={k} className={(k === 0 ? 'inicial' : '') + (sel === i && k === txt[i].length ? ' aqui' : '')}>{txt[i][k] ?? ''}</i>)}</span>
          </button>
        );
      })}
      <Teclado pulsar={pulsar} borrar />
    </div>
  );
}

export function Caja({ cfg, ganar }: Props) {
  const meta = String(cfg.codigo).replace(/\D/g, '').slice(0, 8), n = meta.length;
  const [d, setD] = useState<number[]>(() => Array(n).fill(0));
  const [prev, setPrev] = useState<{ d: string; c: string[] }[]>([]);
  const [hecho, fin] = useVictoria(ganar, 1300);
  const girar = (i: number, s: number) => setD(d.map((x, k) => (k === i ? (x + s + 10) % 10 : x)));
  const probar = () => {
    const w = d.join(''), resto = [...meta], c = Array(n).fill('gris');
    [...w].forEach((x, i) => { if (x === meta[i]) { c[i] = 'verde'; resto[i] = ''; } });
    [...w].forEach((x, i) => { const k = resto.indexOf(x); if (c[i] === 'gris' && k >= 0) { c[i] = 'ambar'; resto[k] = ''; } });
    setPrev([{ d: w, c }, ...prev].slice(0, 5));
    if (w === meta) fin();
  };
  return (
    <div className={'caja-fuerte ' + (hecho ? 'abierta' : '')}>
      <p><strong>Pista:</strong> {cfg.pista}</p>
      <div className="diales" style={{ '--n': n } as React.CSSProperties}>
        <Icono id="estrella" />
        {d.map((x, i) => <div key={i}><button aria-label="Subir" onClick={() => girar(i, 1)}>▲</button><b>{x}</b><button aria-label="Bajar" onClick={() => girar(i, -1)}>▼</button></div>)}
        <Icono id="estrella" />
      </div>
      <button className="btn" onClick={probar} disabled={hecho}>Abrir la caja</button>
      <div className="intentos">{prev.map((p, i) => <div key={prev.length - i}>{[...p.d].map((x, k) => <span key={k} className={'celda ' + p.c[k]}>{x}</span>)}</div>)}</div>
      <small>Verde: número en su lugar. Amarillo: está, pero en otro lugar.</small>
    </div>
  );
}
