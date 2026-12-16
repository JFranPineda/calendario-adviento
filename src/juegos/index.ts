import { soloLetras, type Campo, type Juego } from './base';
import * as P from './palabras';
import * as L from './logica';
import * as D from './destreza';

const num = (k: string, l: string, def: number, min: number, max: number): Campo => ({ k, l, t: 'numero', def, min, max });
const txt = (k: string, l: string, def: string, ayuda?: string, solo?: Campo['solo']): Campo => ({ k, l, t: 'texto', def, ayuda, solo });

export const JUEGOS: Juego[] = [
  { id: 'memoria', nombre: 'Memoria', icono: 'mariposa', guia: 'Encuentra todas las parejas.', C: L.Memoria, campos: [num('parejas', 'Número de parejas', 6, 3, 10)] },
  { id: 'trivia', nombre: '¿Cuánto sabes?', icono: 'frasco', guia: 'Las que falles vuelven al final.', C: P.Trivia, campos: [num('cantidad', 'Preguntas por partida', 7, 1, 20), txt('tema', 'Tema', '', 'Vacío usa todas las preguntas activas. Escribe un tema para usar solo las de ese tema.')] },
  { id: 'rompecabezas', nombre: 'Rompecabezas', icono: 'tacon', guia: 'Ordena la lámina.', C: L.Rompecabezas, campos: [num('lado', 'Piezas por lado', 4, 2, 6)] },
  { id: 'palabra', nombre: 'Palabra del día', icono: 'flor', guia: 'Verde: en su lugar. Amarillo: en otro lugar.', C: P.Palabra, campos: [txt('palabra', 'Palabra', 'NARDO', 'De 4 a 8 letras, sin espacios.', 'letras'), txt('pista', 'Pista', 'Flor blanca que vive en el corazón de Good Girl')] },
  { id: 'sopa', nombre: 'Sopa de letras', icono: 'lazo', guia: 'Toca la primera y la última letra.', C: P.Sopa, campos: [{ k: 'palabras', l: 'Palabras', t: 'lista', solo: 'letras', def: ['JAZMIN', 'TONKA', 'CACAO', 'NARDO', 'ROSA', 'CEDRO'] }] },
  { id: 'luces', nombre: 'Enciende la ciudad', icono: 'luna', guia: 'Deja todas las ventanas encendidas.', C: L.Luces, campos: [num('pasos', 'Dificultad (toques mínimos)', 4, 2, 8)] },
  { id: 'estrellas', nombre: 'Constelación', icono: 'estrella', guia: 'Une las estrellas y mira qué dibujan.', C: D.Estrellas, campos: [] },
  { id: 'frascos', nombre: 'Ordena las esencias', icono: 'atomizador', guia: 'Deja un solo color en cada frasco.', C: L.Frascos, campos: [num('colores', 'Colores', 4, 2, 5)] },
  { id: 'anagrama', nombre: 'Letras revueltas', icono: 'gota', guia: 'Ordena las letras de cada palabra.', C: P.Anagrama, campos: [{ k: 'palabras', l: 'Palabras y pistas', t: 'pares', solo: 'letras', def: ['VAINILLA | Dulce y cálida, sale de una orquídea', 'PERFUME | Lo que deja estela al pasar', 'BERGAMOTA | Cítrico que perfuma el té Earl Grey', 'ABRAZO | Lo primero que te doy al verte'] }] },
  { id: 'simon', nombre: 'Sigue las luces', icono: 'capsula', guia: 'Repite la secuencia. Crece de a una.', C: D.Simon, campos: [num('largo', 'Secuencia final', 6, 3, 12)] },
  { id: 'deslizante', nombre: 'Piezas deslizantes', icono: 'mariposa', guia: 'Ordena del 1 al 8.', C: L.Deslizante, campos: [] },
  { id: 'intruso', nombre: 'El intruso', icono: 'rayo', guia: 'Encuentra el que no es igual.', C: L.Intruso, campos: [num('rondas', 'Rondas', 7, 2, 12)] },
  { id: 'notas', nombre: 'Pirámide olfativa', icono: 'flor', guia: 'Cada nota tiene su momento.', ajustar: sinRepetir, C: L.Notas, campos: [txt('perfume', 'Perfume', 'Good Girl'), { k: 'salida', l: 'Notas de salida', t: 'lista', def: ['Almendra', 'Café'] }, { k: 'corazon', l: 'Notas de corazón', t: 'lista', def: ['Jazmín sambac', 'Nardo'] }, { k: 'fondo', l: 'Notas de fondo', t: 'lista', def: ['Haba tonka', 'Cacao'] }] },
  { id: 'atrapa', nombre: 'Lluvia de regalos', icono: 'regalo', guia: 'Atrapa todo menos los rayos.', C: D.Atrapa, campos: [num('meta', 'Cuántos atrapar', 18, 5, 50)] },
  { id: 'ahorcado', nombre: 'Letra por letra', icono: 'frasco', guia: 'Cada error vacía un poco el frasco.', C: P.Ahorcado, campos: [txt('palabra', 'Palabra o frase', 'STILETTO', undefined, 'letras'), txt('pista', 'Pista', 'La silueta del frasco más famoso de la casa')] },
  { id: 'laberinto', nombre: 'Laberinto', icono: 'corazon', guia: 'Lleva la mariposa hasta el corazón.', C: L.Laberinto, campos: [num('lado', 'Tamaño', 9, 5, 15)] },
  { id: 'cinta', nombre: 'Une la cinta', icono: 'lazo', guia: 'Toca cada pieza para girarla.', C: L.Cinta, campos: [] },
  { id: 'raspa', nombre: 'Raspa y descubre', icono: 'corazon', guia: 'Debajo del dorado hay tres corazones.', C: D.Raspa, campos: [] },
  { id: 'diferencias', nombre: 'Cinco diferencias', icono: 'copa', guia: 'Las dos láminas no son iguales.', C: L.Diferencias, campos: [] },
  { id: 'fusion', nombre: 'Fusión', icono: 'gota', guia: 'Desliza y une iguales.', C: L.Fusion, campos: [num('meta', 'Meta (64, 128, 256)', 64, 16, 1024)] },
  { id: 'mariposa', nombre: 'Atrapa la mariposa', icono: 'mariposa', guia: 'Sale de un cajón distinto cada vez.', C: D.Mariposa, campos: [num('meta', 'Cuántas atrapar', 12, 5, 40)] },
  { id: 'mensaje', nombre: 'Mensaje secreto', icono: 'luna', guia: 'Cada número es una letra.', C: P.Mensaje, campos: [txt('mensaje', 'Mensaje', 'Contigo cualquier lugar es mi favorito', undefined, 'letras')] },
  { id: 'mezcla', nombre: 'La perfumista', icono: 'atomizador', guia: 'Combina tres esencias.', C: D.Mezcla, campos: [num('rondas', 'Mezclas', 3, 1, 5)] },
  { id: 'acrostico', nombre: 'Acróstico', icono: 'flor', guia: 'Las iniciales forman un nombre muy especial.', C: P.Acrostico, campos: [{ k: 'filas', l: 'Palabras y pistas', t: 'pares', solo: 'letras', def: ['VAINILLA | Nota dulce que sale de una orquídea', 'ALMENDRA | Fruto seco en la salida de Good Girl', 'LIMON | Cítrico amarillo y muy fresco', 'IRIS | Flor con nombre de parte del ojo', 'AZAHAR | La flor del naranjo'] }] },
  { id: 'caja', nombre: 'La caja fuerte', icono: 'regalo', guia: 'Descubre la clave y ábrela.', C: P.Caja, campos: [txt('codigo', 'Clave (solo números)', '2512', 'De 3 a 8 números. Puede ser una fecha, como 14022025.', 'numeros'), txt('pista', 'Pista', 'La fecha de hoy: día y mes')] },
  { id: 'nonograma', nombre: 'Dibujo escondido', icono: 'corazon', guia: 'Los números esconden un dibujo.', C: L.Nonograma, campos: [] },
  { id: 'alinea', nombre: 'Alinea tres', icono: 'tacon', guia: 'Junta tres iguales.', C: L.Alinea, campos: [num('meta', 'Piezas por juntar', 45, 10, 200)] },
  { id: 'torre', nombre: 'Torre de regalos', icono: 'regalo', guia: 'Apila las cajas bien derechas.', C: D.Torre, campos: [num('pisos', 'Pisos', 8, 4, 20)] },
  { id: 'espinas', nombre: 'El jardín', icono: 'flor', guia: 'El número dice cuántas espinas lo rodean.', C: L.Espinas, campos: [num('espinas', 'Espinas', 6, 3, 12)] },
  { id: 'estela', nombre: 'La estela', icono: 'mariposa', guia: 'Junta corazones sin cruzar tu estela.', C: D.Estela, campos: [num('meta', 'Corazones', 8, 3, 30)] },
  { id: 'brindis', nombre: 'El brindis', icono: 'copa', guia: 'El último brindis del año pide buen pulso.', C: D.Brindis, campos: [num('brindis', 'Brindis', 5, 3, 10)] },
];
export const juego = (id: string) => JUEGOS.find((j) => j.id === id) ?? JUEGOS[0];

/** Un texto sirve si conserva algo jugable: una palabra sin letras dejaría el juego sin solución. */
const sirve = (c: Campo, v: string) => {
  const t = c.t === 'pares' ? v.split('|')[0] : v;
  return c.solo === 'letras' ? soloLetras(t).length > 0 : c.solo === 'numeros' ? /\d/.test(t) : t.trim().length > 0;
};

/** Mezcla los valores por defecto con lo que Jesus haya cambiado; lo vacío o injugable vuelve al original. */
export const configDe = (j: Juego, config: Record<string, unknown>) => {
  const cfg = Object.fromEntries(j.campos.map((c) => {
    const v = config[c.k];
    if (Array.isArray(c.def)) { const l = Array.isArray(v) ? v.map(String).filter((x) => sirve(c, x)) : []; return [c.k, l.length ? l : c.def]; }
    if (c.t === 'numero') { const x = Number(v); return [c.k, v !== undefined && v !== '' && Number.isFinite(x) ? Math.min(c.max!, Math.max(c.min!, Math.round(x))) : c.def]; }
    return [c.k, typeof v === 'string' && sirve(c, v) ? v : c.def];
  }));
  return j.ajustar ? j.ajustar(cfg) : cfg;
};

/** Una nota repetida en dos niveles haría imposible la pirámide: se queda en el primero. */
function sinRepetir(cfg: Record<string, any>) {
  const vistas = new Set<string>(), r = { ...cfg };
  for (const k of ['salida', 'corazon', 'fondo']) r[k] = (cfg[k] as string[]).map((n) => n.trim()).filter((n) => { const c = n.toLowerCase(); if (vistas.has(c)) return false; vistas.add(c); return true; });
  return r;
}
