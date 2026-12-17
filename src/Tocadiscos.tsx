import { useEffect, useRef, useState } from 'react';
import { crearReproductor, estadoDe, idYoutube, minutos, partirCancion, type EstadoCancion, type Reproductor } from './cancion';

const NOTA: Partial<Record<EstadoCancion, string>> = {
  arrancando: 'Poniendo el disco…',
  anuncio: 'YouTube pasa un anuncio y luego empieza. Si aparece «Saltar», tócalo en la portada.',
  toca: 'Toca la portada para que empiece.',
  corte: 'Se cortó la música. Dale play otra vez.',
  falla: 'YouTube no dejó que suene aquí. Escúchala en su página.',
};

/** Tema y artista, y si el enlace es de YouTube, un disco que suena sin salir del calendario. */
export function Tocadiscos({ titulo, enlace }: { titulo: string; enlace: string }) {
  const { tema, artista } = partirCancion(titulo), id = idYoutube(enlace);
  const raiz = useRef<HTMLElement>(null), caja = useRef<HTMLDivElement>(null), rep = useRef<Reproductor | null>(null);
  const listo = useRef(false), pedido = useRef(0), antes = useRef(0), moviendo = useRef(false);
  const donde = useRef(0), trabado = useRef(0), rescates = useRef(0), sono = useRef(false);
  const [abierto, setAbierto] = useState(false);
  const [estado, setEstado] = useState<EstadoCancion>('lista');
  const [t, setT] = useState(0);
  const [dura, setDura] = useState(0);
  const [armado, setArmado] = useState(0); // sube para cambiar el reproductor por uno nuevo

  // YouTube a veces se traba al adelantar: primero se recarga desde ese segundo y, si no basta, se cambia el reproductor.
  const rescatar = () => {
    trabado.current = 0;
    if (!id || !rep.current || rescates.current++) {
      listo.current = false;
      if (!sono.current) { setEstado('falla'); return; }
      sono.current = false; pedido.current = 0; donde.current = 0;
      setT(0); setEstado('corte'); setArmado((n) => n + 1);
      return;
    }
    pedido.current = Date.now();
    setEstado('arrancando'); // antes: YouTube puede contestar al instante que no se puede
    rep.current.loadVideoById({ videoId: id, startSeconds: donde.current });
  };

  // Se prepara al abrir el día: el iPhone solo deja sonar si play ocurre en el mismo toque.
  useEffect(() => {
    let vivo = true;
    listo.current = false;
    if (!id || !caja.current) return;
    crearReproductor(caja.current, id, {
      listo: () => { if (!vivo) return; listo.current = true; if (pedido.current) rep.current?.playVideo(); },
      falla: (codigo) => { if (!vivo) return; if (codigo === 5 && pedido.current) rescatar(); else { listo.current = false; setEstado('falla'); } },
    }, () => vivo).then((r) => { if (vivo) rep.current = r; else r?.destroy(); }, () => { if (vivo) setEstado('falla'); });
    return () => { vivo = false; rep.current?.destroy(); rep.current = null; };
  }, [id, armado]);

  useEffect(() => {
    if (!abierto) return;
    const reloj = setInterval(() => {
      const r = rep.current, espera = Date.now() - pedido.current;
      if (!r || !listo.current) { if (pedido.current && espera > 12_000) setEstado('falla'); return; }
      const e = r.getPlayerState(), ahora = r.getCurrentTime() || 0, avanza = ahora !== antes.current;
      antes.current = ahora;
      if (e === 0 && pedido.current) { // al terminar vuelve a la portada, sin videos sugeridos
        pedido.current = 0; donde.current = 0; r.cueVideoById(id!); setT(0); setEstado('lista');
      }
      if (e === 1) pedido.current ||= Date.now(); // también puede empezar tocando la portada
      if (!pedido.current) return;
      if (e === 1) { rescates.current = 0; sono.current = true; }
      trabado.current = e === 3 && !avanza ? trabado.current || Date.now() : 0;
      if (trabado.current && Date.now() - trabado.current > 8000) return rescatar();
      const nuevo = estadoDe({ estado: e, avanza, espera });
      setEstado(nuevo);
      if (nuevo === 'sonando' || nuevo === 'pausa') { setDura(r.getDuration() || 0); if (!moviendo.current) { donde.current = ahora; setT(ahora); } }
    }, 400);
    return () => clearInterval(reloj);
  }, [abierto, id]);

  const activo = estado === 'sonando' || estado === 'anuncio' || estado === 'arrancando';
  const tocar = () => {
    const r = rep.current;
    if (activo) { if (listo.current) r?.pauseVideo(); if (estado !== 'sonando') { pedido.current = 0; setEstado('pausa'); } return; }
    pedido.current = Date.now();
    setEstado('arrancando');
    if (listo.current) r?.playVideo(); // dentro del mismo toque
    if (!abierto) {
      setAbierto(true);
      setTimeout(() => raiz.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 650);
    }
  };

  if (!tema && !artista) return null;
  const pct = dura ? (t / dura) * 100 : 0;
  return (
    <section ref={raiz} className={`cancion ${abierto ? 'abierta' : ''} ${estado}`} aria-label="Canción del día">
      {id && <div className="plato" inert={!abierto}><div><div className="funda"><i className="disco" aria-hidden="true"><i /></i><div className="caratula" ref={caja} /></div></div></div>}
      <div className="ficha">
        {id && <span className="mini"><img src={`https://i.ytimg.com/vi/${id}/mqdefault.jpg`} alt="" /></span>}
        <dl>
          {tema && <div><dt>Tema</dt><dd className="tema">{tema}</dd></div>}
          {artista && <div><dt>Artista</dt><dd>{artista}</dd></div>}
        </dl>
        {id && estado !== 'falla' ? (
          <button className="play" aria-label={activo ? 'Pausar la canción' : 'Escuchar la canción'} onClick={(e) => { tocar(); if (e.detail) e.currentTarget.blur(); /* que Enter siga siendo del juego */ }}>
            <svg viewBox="0 0 24 24" aria-hidden="true">{activo ? <path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z" /> : <path d="M8 4.500v15l12-7.500z" />}</svg>
          </button>
        ) : enlace && <a className="play" href={id ? `https://music.youtube.com/watch?v=${id}` : enlace} target="_blank" rel="noreferrer" aria-label="Escuchar la canción en otra página"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8" fill="none" stroke="currentColor" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round" /></svg></a>}
      </div>
      {id && abierto && estado !== 'falla' && (
        <div className="avance">
          <span>{minutos(t)}</span>
          <input type="range" min={0} max={Math.max(1, Math.floor(dura))} value={Math.floor(t)} disabled={!dura || estado === 'anuncio'} aria-label="Avance de la canción" aria-valuetext={`${minutos(t)} de ${minutos(dura)}`} style={{ '--va': pct + '%' } as React.CSSProperties}
            onPointerDown={() => { moviendo.current = true; }} onPointerUp={() => { moviendo.current = false; }} onPointerCancel={() => { moviendo.current = false; }}
            onChange={(e) => { const s = Number(e.target.value); donde.current = s; setT(s); rep.current?.seekTo(s, true); }} />
          <span>{minutos(dura)}</span>
        </div>
      )}
      {id && abierto && <p className="nota" aria-live="polite">{NOTA[estado]}</p>}
    </section>
  );
}
