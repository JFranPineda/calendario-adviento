import { createContext, useContext, useEffect, useMemo, useRef } from 'react';
import { azar } from './arte';

export const Aviso = createContext<(txt: string, tipo?: 'bien' | 'mal') => void>(() => {});
export const useAviso = () => useContext(Aviso);
export const calma = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** La cuenta que el panel muestra por defecto: Valia, aunque existan otras de prueba. */
export const laJugadora = <T extends { usuario: string; rol: string }>(l: T[]) => l.find((p) => p.usuario === 'valia') ?? l.find((p) => p.rol === 'jugadora');
/** Número del cupón según su día: no depende de cuántos se hayan sorteado antes. */
export const folio = (o: { dia: number }, a: { anio: number }) => `N° ${a.anio}-12${String(o.dia).padStart(2, '0')}`;

/** Los cajones que se abrirán a continuación, todos los de ese mismo momento. */
export function proximos(dias: { dia: number; abre: string | null; abierto: boolean }[], ahora: number) {
  const l = dias.flatMap((d) => { const t = d.abierto || !d.abre ? 0 : Date.parse(d.abre); return t > ahora ? [{ dia: d.dia, t }] : []; });
  if (!l.length) return null;
  const abre = Math.min(...l.map((d) => d.t));
  return { dias: l.filter((d) => d.t === abre).map((d) => d.dia), abre };
}
export function seAbren(n: number[]) {
  if (n.length === 1) return `El cajón ${n[0]} se abre`;
  const ultimo = n[n.length - 1], seguidos = n.length > 2 && ultimo - n[0] === n.length - 1;
  return `Los cajones ${seguidos ? `${n[0]} al ${ultimo}` : `${n.slice(0, -1).join(', ')} y ${ultimo}`} se abren`;
}

export function falta(ms: number) {
  const m = Math.max(1, Math.ceil(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${m % 60}m` : `${m}m`;
}
export const fechaLarga = (iso: string) => {
  const t = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(new Date(iso + 'T12:00:00Z'));
  return t[0].toUpperCase() + t.slice(1);
};

export function Cielo() {
  const e = useMemo(() => { const r = azar(8); return Array.from({ length: 80 }, () => ({ x: r() * 100, y: r() * 100, t: 3 + r() ** 3 * 17, d: r() * 6, v: 3 + r() * 5, o: r() > 0.78 })); }, []);
  return <div className="cielo" aria-hidden="true">{e.map((s, i) => <i key={i} className={s.o ? 'oro' : ''} style={{ left: s.x + '%', top: s.y + '%', width: s.t, height: s.t, animationDelay: -s.d + 's', animationDuration: s.v + 's' }} />)}</div>;
}

/** Confeti al ganar; fuegos artificiales en la sorpresa del 25. */
export function Fiesta({ modo, ms = 3200 }: { modo: 'confeti' | 'fuegos'; ms?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (calma()) return;
    const c = ref.current!, g = c.getContext('2d')!, W = (c.width = innerWidth), H = (c.height = innerHeight);
    const COL = ['#f3cf8c', '#e8304f', '#fff3d6', '#f7a9b0', '#d6128a', '#7fa1ff'];
    type P = { x: number; y: number; vx: number; vy: number; r: number; c: string; a: number; va: number; v: number };
    let p: P[] = [], id = 0, prox = 0;
    const t0 = performance.now();
    let antes = t0;
    const nuevo = (x: number, y: number, vx: number, vy: number, r: number, v: number) => p.push({ x, y, vx, vy, r, v, c: COL[Math.floor(Math.random() * COL.length)], a: Math.random() * 6, va: Math.random() * 8 - 4 });
    if (modo === 'confeti') for (let i = 0; i < 130; i++) nuevo(Math.random() * W, -20 - Math.random() * H * 0.5, Math.random() * 60 - 30, 90 + Math.random() * 150, 3 + Math.random() * 5, 9);
    const paso = (t: number) => {
      const dt = Math.min(0.05, (t - antes) / 1000);
      antes = t;
      if (modo === 'fuegos' && t - t0 < ms && t > prox) {
        prox = t + 260 + Math.random() * 320;
        const x = W * (0.12 + Math.random() * 0.76), y = H * (0.1 + Math.random() * 0.42), n = 46, f = 120 + Math.random() * 140;
        for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, k = f * (0.55 + Math.random() * 0.45); nuevo(x, y, Math.cos(a) * k, Math.sin(a) * k, 1.6 + Math.random() * 1.8, 1.5); }
      }
      g.clearRect(0, 0, W, H);
      p = p.filter((q) => q.v > 0 && q.y < H + 30);
      for (const q of p) {
        q.v -= dt; q.a += q.va * dt; q.x += q.vx * dt; q.y += q.vy * dt;
        if (modo === 'fuegos') { q.vx *= 0.975; q.vy = q.vy * 0.975 + 60 * dt; }
        g.globalAlpha = modo === 'fuegos' ? Math.min(1, q.v) : 0.95;
        g.fillStyle = q.c;
        g.beginPath();
        if (modo === 'fuegos') g.arc(q.x, q.y, q.r, 0, 7); else g.ellipse(q.x, q.y, q.r, q.r * Math.abs(Math.cos(q.a)) + 0.5, q.a, 0, 7);
        g.fill();
      }
      if (p.length || t - t0 < ms) id = requestAnimationFrame(paso);
      else g.clearRect(0, 0, W, H);
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [modo, ms]);
  return <canvas ref={ref} className="fiesta" aria-hidden="true" />;
}
