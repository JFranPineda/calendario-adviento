import { describe, expect, it } from 'vitest';
import { estadoDe, idYoutube, minutos, partirCancion, unirCancion } from '../src/cancion';

describe('canción: tema y artista', () => {
  it('se separan y se vuelven a juntar', () => {
    expect(partirCancion('Mi tema · Mi artista')).toEqual({ tema: 'Mi tema', artista: 'Mi artista' });
    expect(partirCancion('Solo tema')).toEqual({ tema: 'Solo tema', artista: '' });
    expect(partirCancion('')).toEqual({ tema: '', artista: '' });
    for (const [t, a] of [['A', 'B'], ['A', ''], ['', 'B'], ['', '']]) expect(partirCancion(unirCancion(t, a))).toEqual({ tema: t, artista: a });
  });
  it('escribir letra por letra en el panel no pierde espacios ni mueve texto de un campo a otro', () => {
    const escribir = (texto: string, campo: 'tema' | 'artista', base: string) => [...texto].reduce((v, letra) => { const c = partirCancion(v); c[campo] += letra; return unirCancion(c.tema, c.artista); }, base);
    const t = escribir('Uno y Dos', 'tema', ''), todo = escribir('Alguien & Alguien Más', 'artista', t);
    expect(partirCancion(todo)).toEqual({ tema: 'Uno y Dos', artista: 'Alguien & Alguien Más' });
    expect(partirCancion(escribir('A · B', 'artista', 'Tema')).tema).toBe('Tema');
    expect(partirCancion(escribir('A · B', 'tema', ' · Artista')).artista).toBe('Artista');
  });
});

describe('canción: enlace', () => {
  const ID = 'abcDEF_-123';
  it.each([`https://music.youtube.com/watch?v=${ID}`, `https://music.youtube.com/watch?v=${ID}&list=RDAMVM1&si=xyz`, `https://www.youtube.com/watch?app=desktop&v=${ID}`, `https://m.youtube.com/watch?v=${ID}`, `https://youtu.be/${ID}?si=abc`, `https://www.youtube.com/shorts/${ID}`, `https://www.youtube.com/embed/${ID}`, ` https://music.youtube.com/watch?v=${ID} `])('reconoce %s', (u) => expect(idYoutube(u)).toBe(ID));
  it.each(['', 'hola', 'https://open.spotify.com/track/abcDEF_-123', 'https://music.youtube.com/playlist?list=PL123', `https://malo.com/watch?v=${ID}`, `https://youtube.com.malo.com/watch?v=${ID}`, 'https://youtu.be/corto'])('descarta %s', (u) => expect(idYoutube(u)).toBeNull());
});

describe('canción: qué mostrar según lo que hace YouTube', () => {
  const e = (estado: number, avanza: boolean, espera = 0) => estadoDe({ estado, avanza, espera });
  it('sonando, en pausa y cargando', () => { expect(e(1, true)).toBe('sonando'); expect(e(2, false)).toBe('pausa'); expect(e(3, false)).toBe('arrancando'); });
  it('sin empezar pero con el tiempo corriendo es un anuncio', () => { expect(e(-1, true, 500)).toBe('anuncio'); expect(e(-1, true, 20_000)).toBe('anuncio'); });
  it('si el teléfono bloquea el sonido, pide tocar la portada', () => { expect(e(-1, false, 1000)).toBe('arrancando'); expect(e(-1, false, 5000)).toBe('toca'); expect(e(5, false, 5000)).toBe('toca'); });
  it('tiempos', () => { expect(minutos(0)).toBe('0:00'); expect(minutos(65.9)).toBe('1:05'); expect(minutos(600)).toBe('10:00'); expect(minutos(NaN)).toBe('0:00'); });
});
