import { useCallback, useEffect, useRef, useState } from 'react';
import { api, mensaje, urlsFotos, type Ajustes, type Oferta, type Partida, type Recompensa } from './api';
import { Fiesta, fechaLarga, useAviso } from './comun';
import { Icono } from './iconos';
import { configDe, juego } from './juegos';

const folio = (o: Oferta, a: Ajustes) => `N° ${a.anio}-${String(o.folio).padStart(3, '0')}`;

function Vale({ c, pie, clase = '' }: { c: Oferta['opciones'][number]; pie?: string; clase?: string }) {
  return (
    <div className={'vale ' + clase}>
      <small>Cupón canjeable</small>
      <span className="emoji">{c.emoji}</span>
      <h4>{c.titulo}</h4>
      <p>{c.detalle}</p>
      {pie && <footer><span>{pie}</span><i className="barras" /></footer>}
    </div>
  );
}

export function CuponViernes({ oferta, ajustes, cambio, guardar }: { oferta: Oferta; ajustes: Ajustes; cambio: (o: Oferta) => void; guardar?: () => void }) {
  const [sel, setSel] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const aviso = useAviso();
  const hacer = async (f: () => Promise<Oferta>) => { setOcupado(true); try { cambio(await f()); } catch (e) { aviso(mensaje(e), 'mal'); } finally { setOcupado(false); } };
  if (oferta.elegido === null) return (
    <section className="cupones">
      <h3>Es viernes: elige un cupón</h3>
      <div className="dos">{oferta.opciones.map((c, i) => (
        <button key={i} aria-pressed={sel === i} className={sel === i ? 'sel' : sel !== null ? 'otro' : ''} onClick={() => setSel(i)}><Vale c={c} /></button>))}</div>
      <button className="btn" disabled={sel === null || ocupado} onClick={() => hacer(() => api.elegir(oferta.dia, sel!))}>{sel === null ? 'Toca el que más te guste' : 'Me quedo con este'}</button>
    </section>
  );
  const c = oferta.opciones[oferta.elegido];
  const texto = `Hola ${ajustes.de}, quiero canjear mi cupón "${c.titulo}" ${c.emoji} (${folio(oferta, ajustes)}) del calendario de adviento.`;
  return (
    <section className="cupones">
      <Vale c={c} clase="entero" pie={`Para: ${ajustes.para} · De: ${ajustes.de} · ${folio(oferta, ajustes)} · no vence`} />
      <div className="fila-btn">
        <a className="btn" target="_blank" rel="noreferrer" href={`https://wa.me/${ajustes.whatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(texto)}`} onClick={() => { if (!oferta.canjeado_en) void hacer(() => api.canjear(oferta.dia)); }}>{oferta.canjeado_en ? 'Volver a escribirle' : 'Canjear por WhatsApp'}</a>
        {guardar && !oferta.canjeado_en && <button className="btn suave" onClick={guardar}>Guardar para después</button>}
      </div>
    </section>
  );
}

// Seis maneras distintas de revelar la foto, según el día.
const ENTRADAS = ['iris', 'telon', 'bruma', 'persianas', 'giro', 'destello'];

function Premio({ r, ajustes, nuevo, cambio, cerrar, repetir }: { r: Recompensa; ajustes: Ajustes; nuevo: boolean; cambio: (o: Oferta) => void; cerrar: () => void; repetir: () => void }) {
  const [url, setUrl] = useState<string | null>(null);
  const [falla, setFalla] = useState(false);
  useEffect(() => {
    let vivo = true;
    if (r.foto) urlsFotos([r.foto]).then(async (u) => {
      const img = new Image();
      img.src = u[r.foto!];
      await img.decode(); // la transición empieza con la foto ya cargada
      if (vivo) setUrl(img.src);
    }).catch(() => vivo && setFalla(true));
    return () => { vivo = false; };
  }, [r.foto]);
  return (
    <div className="premio-dia">
      {r.oferta && <CuponViernes oferta={r.oferta} ajustes={ajustes} cambio={cambio} guardar={cerrar} />}
      <figure className={`foto ${nuevo ? ENTRADAS[r.dia % ENTRADAS.length] : 'directa'} ${url ? 'lista' : ''}`}>
        {url ? <div className="marco"><img src={url} alt={r.foto_titulo || `Recuerdo del día ${r.dia}`} /><i className="brillo" />{nuevo && <span className="polvo" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${0.5 + (i % 7) * 0.14}s` }} />)}</span>}</div>
          : r.foto && !falla ? <div className="marco espera"><Icono id="estrella" /></div>
          : <div className="marco sin"><Icono id="corazon" /><p>{falla ? 'No pude cargar la foto. Cierra y vuelve a abrir el cajón.' : 'Aquí va una foto muy pronto.'}</p></div>}
        {(r.foto_titulo || r.foto_mensaje) && <figcaption><strong>{r.foto_titulo}</strong>{r.foto_mensaje && <span>{r.foto_mensaje}</span>}</figcaption>}
      </figure>
      <button className="enlace" onClick={repetir}>Jugar otra vez</button>
    </div>
  );
}

export function Dia({ dia, fecha, completado, directo, ajustes, cerrar, alGanar }: { dia: number; fecha: string; completado: boolean; /** Abre el juego aunque ya esté ganado. */ directo?: boolean; ajustes: Ajustes; cerrar: () => void; alGanar: (dia: number) => void }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [partida, setPartida] = useState<Partida | null>(null);
  const [premio, setPremio] = useState<Recompensa | null>(null);
  const [fase, setFase] = useState<'carga' | 'juego' | 'saliendo' | 'premio'>('carga');
  const [nuevo, setNuevo] = useState(false);
  const [error, setError] = useState('');
  const [ronda, setRonda] = useState(0);

  const jugar = useCallback(async () => {
    setError(''); setFase('carga');
    try { setPartida(await api.jugar(dia)); setRonda((r) => r + 1); setFase('juego'); } catch (e) { setError(mensaje(e)); }
  }, [dia]);
  const ver = useCallback(async () => {
    setError(''); setFase('carga');
    try { setPremio(await api.recompensa(dia)); setNuevo(false); setFase('premio'); } catch (e) { setError(mensaje(e)); }
  }, [dia]);
  useEffect(() => {
    const d = dlg.current!;
    if (!d.open) { d.showModal(); d.focus(); }
    void (completado && !directo ? ver() : jugar());
  }, []);
  const guardar = useCallback(async () => {
    setError('');
    try { const r = await api.completar(dia); setPremio(r); setNuevo(true); setFase('premio'); dlg.current?.scrollTo({ top: 0 }); alGanar(dia); } catch (e) { setError(mensaje(e)); }
  }, [dia, alGanar]);
  const ganar = useCallback(() => { setFase('saliendo'); setTimeout(() => void guardar(), 550); }, [guardar]);

  const j = partida && juego(partida.juego);
  const cancion = premio ?? partida;
  return (
    <dialog ref={dlg} tabIndex={-1} className={`dia ${fase}`} onClose={cerrar} onClick={(e) => e.target === dlg.current && fase === 'premio' && dlg.current?.close()} aria-label={`Día ${dia}`}>
      <div className="dentro">
        <header>
          <p>{fechaLarga(fecha)}</p>
          <h2>{fase === 'premio' ? (nuevo ? '¡Lo lograste!' : 'Tu recuerdo') : j?.nombre ?? ' '}</h2>
          {fase === 'juego' && j && <p className="guia">{j.guia}</p>}
          <button className="cerrar" aria-label="Cerrar" onClick={() => dlg.current?.close()}><svg viewBox="0 0 20 20"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg></button>
        </header>
        {error ? <div className="centro"><p>{error}</p><button className="btn" onClick={() => void (fase === 'saliendo' ? guardar() : completado && !partida ? ver() : jugar())}>Intentar otra vez</button></div>
          : fase === 'carga' ? <div className="centro espera"><Icono id="estrella" /></div>
          : fase === 'premio' && premio ? <Premio r={premio} ajustes={ajustes} nuevo={nuevo} cambio={(oferta) => setPremio({ ...premio, oferta })} cerrar={() => dlg.current?.close()} repetir={() => void jugar()} />
          : partida && j && <div className="juego" data-juego={j.id} key={ronda}><j.C cfg={configDe(j, partida.config)} ganar={ganar} preguntas={partida.preguntas} /></div>}
        {cancion?.cancion_titulo && fase !== 'carga' && (cancion.cancion_url
          ? <a className="cancion" href={cancion.cancion_url} target="_blank" rel="noreferrer">♪ Canción del día: {cancion.cancion_titulo} ↗</a>
          : <span className="cancion">♪ Canción del día: {cancion.cancion_titulo}</span>)}
      </div>
      {fase === 'premio' && nuevo && <Fiesta modo="confeti" />}
    </dialog>
  );
}
