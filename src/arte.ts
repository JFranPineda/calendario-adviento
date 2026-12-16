import { useEffect, useState } from 'react';
import { SPRITE } from './iconos';

/** Generador con semilla: la ciudad sale siempre igual. */
export function azar(semilla: number) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const uri = (w: number, h: number, cuerpo: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${cuerpo}</svg>`)}")`;

const ORO = '#f3cf8c';
const f = (n: number) => n.toFixed(1);

function estrella(x: number, y: number, r: number, op = 1) {
  const k = r * 0.09, d = r * 0.42;
  return `<path opacity="${op}" fill="${ORO}" d="M${f(x)} ${f(y - r)}L${f(x + k)} ${f(y - k)}L${f(x + r)} ${f(y)}L${f(x + k)} ${f(y + k)}L${f(x)} ${f(y + r)}L${f(x - k)} ${f(y + k)}L${f(x - r)} ${f(y)}L${f(x - k)} ${f(y - k)}Z"/><path opacity="${op}" stroke="${ORO}" stroke-width="${f(r * 0.05 + 0.5)}" d="M${f(x - d)} ${f(y - d)}L${f(x + d)} ${f(y + d)}M${f(x + d)} ${f(y - d)}L${f(x - d)} ${f(y + d)}"/>`;
}

function nube(x: number, y: number, w: number, r: () => number, relleno = '#b3002a') {
  // Arcos entre puntos que suben y bajan: una nube redonda con base plana.
  const alto = w * (0.2 + r() * 0.08), xs = [0, 0.17, 0.4, 0.66, 0.86, 1], ys = [0, 0.5, 0.95, 0.8, 0.4, 0];
  let d = `M${f(x)} ${f(y)}`;
  for (let i = 1; i < xs.length; i++) {
    const dx = (xs[i] - xs[i - 1]) * w, dy = (ys[i - 1] - ys[i]) * alto, rad = Math.hypot(dx, dy) * 0.56;
    d += `a${f(rad)} ${f(rad)} 0 0 1 ${f(dx)} ${f(dy)}`;
  }
  d += `q${f(w * 0.03)} ${f(w * 0.06)} ${f(-w * 0.06)} ${f(w * 0.06)}h${f(-w * 0.88)}q${f(-w * 0.09)} 0 ${f(-w * 0.06)} ${f(-w * 0.06)}Z`;
  const rizo = (a: number, b: number, t: number) => `M${f(x + w * a)} ${f(y - alto * b)}a${f(w * t)} ${f(w * t)} 0 0 1 ${f(w * t * 1.7)} ${f(w * t * 0.3)}`;
  return `<path d="${d}" fill="${relleno}" stroke="${ORO}" stroke-width="2"/><path d="${rizo(0.24, 0.35, 0.08)}${rizo(0.5, 0.5, 0.09)}" fill="none" stroke="${ORO}" stroke-width="1.4" opacity=".7"/>`;
}

function torre(x: number, base: number, w: number, h: number, tipo: number, r: () => number) {
  const y = base - h;
  let s = `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${tipo % 2 ? '#8e001f' : '#a50126'}" stroke="${ORO}" stroke-width="1.6"/>`;
  if (tipo === 0) {
    for (let i = 1; i < 7; i++) s += `<path d="M${f(x + (w * i) / 7)} ${f(y + 8)}V${f(base)}" stroke="${ORO}" stroke-width="${i % 2 ? 2.4 : 1}"/>`;
    s += `<path d="M${f(x + w * 0.18)} ${f(y)}v${f(-w * 0.4)}h${f(w * 0.64)}v${f(w * 0.4)}" fill="#a50126" stroke="${ORO}" stroke-width="1.6"/><path d="M${f(x + w / 2)} ${f(y - w * 0.4)}v${f(-w * 1.3)}" stroke="${ORO}" stroke-width="3"/>`;
  } else if (tipo === 1) {
    const c = Math.max(3, Math.round(w / 15)), fl = Math.round(h / 17), cw = w / c, ch = h / fl;
    for (let i = 0; i < c; i++) for (let j = 0; j < fl; j++) if (r() > 0.38) s += `<rect x="${f(x + i * cw + cw * 0.22)}" y="${f(y + j * ch + ch * 0.25)}" width="${f(cw * 0.56)}" height="${f(ch * 0.5)}" fill="${ORO}" opacity="${r() > 0.4 ? 1 : 0.45}"/>`;
  } else if (tipo === 2) {
    const fl = Math.round(h / 13), ch = h / fl;
    s += `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" fill="${ORO}"/>`;
    for (let j = 0; j <= fl; j++) s += `<path d="M${f(x)} ${f(y + j * ch)}h${f(w)}" stroke="#a50126" stroke-width="3.5"/>`;
    for (let i = 1; i < 9; i++) s += `<path d="M${f(x + (w * i) / 9)} ${f(y)}v${f(h)}" stroke="#a50126" stroke-width="1.6"/>`;
  } else {
    s += `<path d="M${f(x)} ${f(y)}l${f(w / 2)} ${f(-w * 0.45)}l${f(w / 2)} ${f(w * 0.45)}Z" fill="#a50126" stroke="${ORO}" stroke-width="1.6"/>`;
    const fl = Math.round(h / 22);
    for (let j = 0; j < fl; j++) for (let i = 0; i < 3; i++) if (r() > 0.25) s += `<rect x="${f(x + w * (0.14 + i * 0.28))}" y="${f(y + 8 + (j * h) / fl)}" width="${f(w * 0.15)}" height="${f((h / fl) * 0.55)}" fill="none" stroke="${ORO}" stroke-width="1.5"/>`;
  }
  return s;
}

function ciudad(W: number, H: number, horizonte: number, semilla: number) {
  const r = azar(semilla);
  let s = '';
  for (let capa = 0; capa < 2; capa++) {
    const maxAlto = (H - horizonte) * (capa ? 0.62 : 1);
    for (let x = -20; x < W; ) {
      const w = 48 + r() * 58, tipo = Math.floor(r() * 4);
      s += torre(x, H, w, maxAlto * (0.45 + r() * 0.55), tipo, r);
      x += w + (capa ? 4 + r() * 34 : r() * 8);
    }
    for (let x = -60; x < W; x += 150 + r() * 120) s += nube(x, H - maxAlto * (0.28 + r() * 0.5), 130 + r() * 90, r);
  }
  for (let x = -60; x < W; x += 120) s += nube(x, H - 6 - r() * 18, 190, r, '#c4002f');
  return s;
}

function cielo(W: number, hasta: number, semilla: number) {
  const r = azar(semilla);
  let s = '';
  for (let i = 0; i < (W * hasta) / 26000; i++) s += estrella(r() * W, r() * hasta, 5 + r() * 12, 0.5 + r() * 0.5);
  for (let i = 0; i < Math.max(3, (W * hasta) / 110000); i++) s += estrella(40 + r() * (W - 80), 30 + r() * (hasta - 60), 30 + r() * 28);
  for (let i = 0; i < Math.max(2, (W * hasta) / 120000); i++) s += nube(r() * (W - 160), 70 + r() * (hasta - 90), 120 + r() * 80, r);
  return s;
}

const FONDO = `<defs><linearGradient id="f" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d90a38"/><stop offset=".6" stop-color="#c4002f"/><stop offset="1" stop-color="#a00026"/></linearGradient></defs>`;

/** Frente de los cajones: una sola ciudad repartida entre todos. */
export const arteCaja = (W: number, H: number) =>
  uri(W, H, `${FONDO}<rect width="${W}" height="${H}" fill="url(#f)"/>${cielo(W, H * 0.46, 11)}${ciudad(W, H, H * 0.36, 4)}`);

/** Interior de las puertas: cintas, polvo de oro y estrellas. */
export const arteInterior = () => {
  const r = azar(77);
  let s = '';
  for (let i = 0; i < 26; i++) {
    const x = r() * 400, y = r() * 800, a = r() * 360;
    if (i % 3 === 0) {
      let polvo = '';
      for (let k = 0; k < 46; k++) { const t = r(); polvo += `<circle cx="${f(-45 + t * 90 + r() * 5)}" cy="${f(-Math.sin(t * Math.PI) * 24 + r() * 9)}" r="${f(0.7 + r() * 1.6)}"/>`; }
      s += `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(a / 3 - 60)})" fill="${ORO}">${polvo}</g>`;
    } else if (i % 3 === 1) s += `<path transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})" d="M-60 0q30 -46 60 -8t62 4" fill="none" stroke="#8e001f" stroke-width="3"/><path transform="translate(${f(x)} ${f(y)}) rotate(${f(a)})" d="M-40 12q26 -30 50 -4" fill="none" stroke="${ORO}" stroke-width="1.6"/>`;
    else s += estrella(x, y, 10 + r() * 16);
  }
  return uri(400, 800, `${FONDO}<rect width="400" height="800" fill="url(#f)"/>${s}`);
};

/** Portada cerrada: ventanilla de avión con la ciudad de noche. */
export const artePortada = () => {
  const r = azar(5);
  let polvo = '';
  for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) for (let i = 0; i < 260; i++) {
    const t = i / 260, x = 60 + Math.sin(t * 5.2) * 130 + t * 40 + r() * 10, y = 60 + t * 330 + Math.sin(t * 9) * 26 + r() * 10;
    polvo += `<circle cx="${f(sx > 0 ? x : 1000 - x)}" cy="${f(sy > 0 ? y : 880 - y)}" r="${f(0.8 + r() * 2)}"/>`;
  }
  return uri(1000, 1000, `${FONDO}<rect width="1000" height="1000" fill="url(#f)"/><g fill="${ORO}">${polvo}</g>
    <g fill="none" stroke="${ORO}" stroke-width="3"><rect x="262" y="120" width="476" height="640" rx="225" fill="#b5002b"/><rect x="292" y="152" width="416" height="576" rx="200" stroke-opacity=".6"/></g>
    <clipPath id="v"><rect x="325" y="186" width="350" height="508" rx="168"/></clipPath>
    <g clip-path="url(#v)"><rect x="325" y="186" width="350" height="508" fill="#a50126"/><g transform="translate(300 180) scale(.8)">${cielo(500, 260, 24)}${ciudad(500, 650, 270, 9)}</g></g>
    <rect x="325" y="186" width="350" height="508" rx="168" fill="none" stroke="${ORO}" stroke-width="4"/>`);
};

/** Lámina para los rompecabezas: no adelanta la foto del día. */
export const escena = (icono: string, semilla: number) => {
  const r = azar(semilla);
  let luces = '';
  for (let i = 0; i < 40; i++) luces += estrella(r() * 600, r() * 330, 3 + r() * 11, 0.4 + r() * 0.6);
  return uri(600, 600, `<defs>${SPRITE}<linearGradient id="n" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#070c33"/><stop offset=".7" stop-color="#27378f"/><stop offset="1" stop-color="#6a3a86"/></linearGradient></defs>
    <rect width="600" height="600" fill="url(#n)"/>${luces}<circle cx="300" cy="300" r="218" fill="#fff" opacity=".07"/><g opacity=".95">${ciudad(600, 600, 400, semilla + 3)}</g>
    <use href="#i-estrella" x="40" y="36" width="120" height="120"/><use href="#i-lazo" x="440" y="440" width="140" height="140"/><use href="#i-flor" x="24" y="440" width="120" height="120"/><use href="#i-${icono}" x="130" y="120" width="340" height="340"/>`);
};

/** Convierte un fondo SVG en imagen una sola vez. Safari vuelve a dibujar el SVG en cada cuadro de animación. */
export function useLamina(css: string, w: number, h: number) {
  const [fondo, setFondo] = useState(css);
  useEffect(() => {
    let vivo = true, url = '';
    setFondo(css);
    void (async () => {
      const img = new Image();
      img.src = css.slice(5, -2);
      await img.decode();
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      c.getContext('2d')!.drawImage(img, 0, 0, w, h);
      const b = await new Promise<Blob | null>((si) => c.toBlob(si, 'image/jpeg', 0.92));
      if (!b || !vivo) return;
      url = URL.createObjectURL(b);
      const lista = new Image();
      lista.src = url;
      await lista.decode(); // sin este paso se vería un parpadeo al cambiar
      if (vivo) setFondo(`url("${url}")`);
    })().catch(() => { /* queda el SVG original */ });
    return () => { vivo = false; if (url) URL.revokeObjectURL(url); };
  }, [css, w, h]);
  return fondo;
}
