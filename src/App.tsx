import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, configurado, mensaje, mini, sb, tabla, urlsFotos, type Calendario, type DiaVista, type Oferta, type Perfil } from './api';
import { Caja } from './Caja';
import { Aviso, Cielo, falta, fechaLarga, Fiesta, laJugadora, useAviso } from './comun';
import { CuponViernes, Dia } from './Dia';
import { Icono, Sprite } from './iconos';

const Panel = lazy(() => import('./Panel'));
type Vista = 'calendario' | 'vales' | 'recuerdos' | 'panel';

function Entrar() {
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  return (
    <main className="entrar">
      <Icono id="estrella" className="cima" />
      <h1>Para <em>Valia</em></h1>
      <p>Un cajón por noche, hasta Navidad.</p>
      <form onSubmit={async (e) => { e.preventDefault(); setOcupado(true); setError(''); try { await api.entrar(usuario, clave); } catch (x) { setError(mensaje(x)); setOcupado(false); } }}>
        <label>Usuario<input name="username" autoCorrect="off" spellCheck={false} value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" autoCapitalize="none" required /></label>
        <label>Contraseña<input name="password" type="password" value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password" required /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn" disabled={ocupado}>{ocupado ? 'Abriendo…' : 'Entrar'}</button>
      </form>
      <div className="pies"><Icono id="mariposa" /><Icono id="tacon" /><Icono id="capsula" /></div>
    </main>
  );
}

function Vales({ cal, abrirDia }: { cal: Calendario; abrirDia: (n: number) => void }) {
  const [l, setL] = useState<Oferta[] | null>(null);
  const [abierto, setAbierto] = useState<number | null>(null);
  const aviso = useAviso();
  useEffect(() => { api.misVales().then(setL, (e) => { aviso(mensaje(e), 'mal'); setL([]); }); }, [cal]);
  if (!l) return <div className="centro espera"><Icono id="estrella" /></div>;
  if (!l.length) return <div className="vacio"><Icono id="estrella" /><h3>Aún no hay cupones</h3><p>Gana el juego de un viernes, los días con estrella, y elige el primero.</p></div>;
  const fecha = (n: number) => cal.dias.find((d) => d.dia === n)?.fecha;
  return (
    <ul className="lista-vales">{l.map((o) => {
      const c = o.elegido === null ? null : o.opciones[o.elegido];
      return (
        <li key={o.dia}>
          <button className="resumen" aria-expanded={abierto === o.dia} onClick={() => (c ? setAbierto(abierto === o.dia ? null : o.dia) : abrirDia(o.dia))}>
            <span className="emoji">{c?.emoji ?? '🎁'}</span>
            <span><strong>{c?.titulo ?? 'Tienes un cupón por elegir'}</strong><small>{fecha(o.dia) && fechaLarga(fecha(o.dia)!)}</small></span>
            <span className={'sello ' + (o.canjeado_en ? 'usado' : '')}>{!c ? 'Elegir' : o.canjeado_en ? 'Canjeado' : 'Canjear'}</span>
          </button>
          {c && abierto === o.dia && <CuponViernes oferta={o} ajustes={cal.ajustes} cambio={(n) => setL(l.map((x) => (x.dia === n.dia ? n : x)))} />}
        </li>);
    })}</ul>
  );
}

function Recuerdos({ dias, minis, abrirDia }: { dias: DiaVista[]; minis: Record<string, string>; abrirDia: (n: number) => void }) {
  const l = dias.filter((d) => d.completado && d.foto);
  if (!l.length) return <div className="vacio"><Icono id="corazon" /><h3>El álbum está esperando</h3><p>Cada juego ganado guarda aquí su foto.</p></div>;
  return <div className="album">{l.map((d) => <button key={d.dia} onClick={() => abrirDia(d.dia)}><img src={minis[d.foto!]} alt={d.foto_titulo || `Día ${d.dia}`} loading="lazy" /><span><b>{d.dia}</b>{d.foto_titulo}</span></button>)}</div>;
}

function Inicio() {
  const aviso = useAviso();
  const [cal, setCal] = useState<Calendario | null>(null);
  const [error, setError] = useState('');
  const [desfase, setDesfase] = useState(0);
  const [, latido] = useState(0);
  const [vista, setVista] = useState<Vista>('calendario');
  const [dia, setDia] = useState<number | null>(null);
  const [directo, setDirecto] = useState(false);
  const [minis, setMinis] = useState<Record<string, string>>({});
  const [tiembla, setTiembla] = useState<number | null>(null);
  const [abierta, setAbierta] = useState(() => sessionStorage.getItem('caja') === 'abierta');
  const [como, setComo] = useState<string | null>(null);
  const [estreno, setEstreno] = useState(false);
  const [ensayo, setEnsayo] = useState(false);
  const gano25 = useRef(false);
  const extraAntes = useRef(false);

  const cargar = useCallback(async () => {
    try {
      const c = await api.calendario(como ?? undefined);
      setCal(c); setDesfase(Date.parse(c.ahora) - Date.now()); setError('');
      const fotos = c.dias.flatMap((d) => (d.foto ? [d.foto] : []));
      if (fotos.length) { const u = await urlsFotos(fotos.map(mini)); setMinis(Object.fromEntries(fotos.map((f) => [f, u[mini(f)]]))); } else setMinis({});
      return c;
    } catch (e) { setError(mensaje(e)); }
  }, [como]);
  useEffect(() => { void cargar(); }, [cargar]);
  useEffect(() => {
    const id = setInterval(() => latido((n) => n + 1), 10_000), v = () => { if (!document.hidden) void cargar(); };
    document.addEventListener('visibilitychange', v);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', v); };
  }, [cargar]);

  const ahora = Date.now() + desfase;
  const proximo = cal?.dias.find((d) => !d.abierto && Date.parse(d.abre) > ahora);
  // A medianoche de Lima el cajón nuevo se abre solo, sin recargar la página.
  const abre = proximo ? Date.parse(proximo.abre) : 0;
  useEffect(() => {
    if (!abre) return;
    const ms = abre - (Date.now() + desfase) + 1500;
    if (ms > 2 ** 31 - 1) return;
    const id = setTimeout(() => void cargar(), ms);
    return () => clearTimeout(id);
  }, [abre, desfase, cargar]);

  const celebrar = () => { setEstreno(true); setTimeout(() => setEstreno(false), 9000); };
  const alGanar = useCallback((n: number) => { if (n === 25) gano25.current = true; }, []);
  const cerrarDia = async () => {
    const antes = extraAntes.current;
    setDia(null);
    const c = await cargar();
    if (gano25.current && c?.extra && !antes) { setVista('calendario'); celebrar(); }
    gano25.current = false;
  };
  const abrirDia = (n: number, probar = false) => { extraAntes.current = cal?.extra ?? false; setDirecto(probar); setDia(n); };

  if (error && !cal) return <main className="vacio"><Icono id="luna" /><h3>No pude abrir el calendario</h3><p>{error}</p><div className="fila-btn"><button className="btn" onClick={() => void cargar()}>Intentar otra vez</button><button className="btn suave" onClick={() => void api.salir()}>Cambiar de cuenta</button></div></main>;
  if (!cal) return <div className="centro espera pantalla"><Icono id="estrella" /></div>;

  const admin = cal.perfil.rol === 'admin', { ajustes } = cal;
  const extra = cal.extra && !ensayo;
  const ganados = cal.dias.filter((d) => d.completado).length;
  const tocar = (d: DiaVista) => {
    if (como) return aviso('Vista previa: así ve Valia su calendario ahora.');
    if (d.completado || (d.abierto && cal.perfil.permisos.jugar) || admin) return abrirDia(d.dia);
    setTiembla(d.dia);
    setTimeout(() => setTiembla(null), 500);
    const ms = Date.parse(d.abre) - ahora;
    aviso(d.abierto ? 'Por ahora los juegos están en pausa.' : ms > 0 ? `El cajón ${d.dia} se abre en ${falta(ms)}.` : `${ajustes.de} todavía guarda este cajón.`);
  };
  const [primera, ...resto] = ajustes.titulo.trim().split(/\s+(?=\S+$)/);
  const abierto = dia !== null ? cal.dias.find((d) => d.dia === dia) : undefined;
  const PESTANAS: [Vista, string, string, boolean][] = [['calendario', 'Calendario', 'regalo', true], ['vales', 'Mis cupones', 'lazo', admin || cal.perfil.permisos.cupones], ['recuerdos', 'Recuerdos', 'corazon', admin || cal.perfil.permisos.fotos], ['panel', 'Panel', 'estrella', admin]];
  const deHoy = !como && abierta && vista === 'calendario' ? cal.dias.find((d) => d.hoy && d.abierto && !d.completado) : undefined;

  return (
    <div className={'pagina v-' + vista}>
      <header className="titular">
        <div className="sesion"><span>{cal.perfil.nombre}</span><button onClick={() => void api.salir()}>Salir</button></div>
        <h1>{primera} {resto.length > 0 && <em>{resto.join(' ')}</em>}</h1>
        <p>{ajustes.subtitulo}</p>
        <p className="datos"><span>{ganados} de {extra ? 31 : 25} recuerdos</span>{proximo && <span>El cajón {proximo.dia} se abre en {falta(abre - ahora)}</span>}</p>
        {deHoy && <button className="btn de-hoy" onClick={() => tocar(deHoy)}>Abrir el cajón de hoy</button>}
        <nav aria-label="Secciones">{PESTANAS.filter((x) => x[3]).map(([k, l, ic]) => <button key={k} aria-current={vista === k ? 'page' : undefined} onClick={() => { setVista(k); window.scrollTo({ top: 0 }); }}><Icono id={ic} /><span>{l}</span></button>)}</nav>
      </header>

      {vista === 'calendario' && (
        <main className="escenario">
          {admin && <div className="barra-admin">
            <button className={como ? 'activo' : ''} onClick={async () => { if (como) return setComo(null); try { const p = laJugadora(await tabla<Perfil>('perfiles', 'usuario')); if (p) setComo(p.id); } catch (e) { aviso(mensaje(e), 'mal'); } }}>{como ? 'Volver a mi vista' : 'Ver como Valia'}</button>
            {!como && <button onClick={() => { setEnsayo(true); setTimeout(() => { setEnsayo(false); celebrar(); }, 900); }}>Ensayar la sorpresa del 25</button>}
          </div>}
          {cal.dias.length ? <Caja dias={cal.dias} minis={minis} tocar={tocar} tiembla={tiembla} nombre={ajustes.para} abierta={abierta} abrir={() => { sessionStorage.setItem('caja', 'abierta'); setAbierta(true); }} extra={extra} estreno={estreno} tituloExtra={ajustes.titulo_extra} textoExtra={ajustes.texto_extra} />
            : <div className="vacio"><Icono id="luna" /><h3>El calendario está en pausa</h3><p>{ajustes.de} lo abrirá pronto.</p></div>}
          <div className="piso">
            <p className="leyenda"><Icono id="estrella" /> Los viernes traen cupón. Cada cajón se abre a medianoche, hora de Lima.</p>
            <div className="pies"><Icono id="mariposa" /><Icono id="tacon" /><Icono id="capsula" /></div>
          </div>
        </main>
      )}
      {vista === 'vales' && <main className="hoja"><Vales cal={cal} abrirDia={abrirDia} /></main>}
      {vista === 'recuerdos' && <main className="hoja"><Recuerdos dias={cal.dias} minis={minis} abrirDia={abrirDia} /></main>}
      {vista === 'panel' && admin && <main className="hoja ancha"><Suspense fallback={<div className="centro espera"><Icono id="estrella" /></div>}><Panel probar={(n) => abrirDia(n, true)} cambio={() => void cargar()} /></Suspense></main>}

      {abierto && <Dia key={abierto.dia} dia={abierto.dia} fecha={abierto.fecha} completado={abierto.completado} directo={directo} ajustes={ajustes} cerrar={() => void cerrarDia()} alGanar={alGanar} />}
      {estreno && <Fiesta modo="fuegos" ms={6500} />}
    </div>
  );
}

export function App() {
  const [sesion, setSesion] = useState<string | null | undefined>(configurado ? undefined : null);
  const [toast, setToast] = useState<{ t: string; k: number; tipo: string } | null>(null);
  const aviso = useMemo(() => { let id = 0; return (t: string, tipo = 'bien') => { clearTimeout(id); setToast({ t, k: Date.now(), tipo }); id = window.setTimeout(() => setToast(null), 3800); }; }, []);
  useEffect(() => {
    if (!configurado) return;
    const { data } = sb.auth.onAuthStateChange((_, s) => setSesion(s?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);
  return (
    <Aviso.Provider value={aviso}>
      <Sprite /><Cielo />
      {!configurado ? <main className="vacio"><Icono id="luna" /><h3>Falta conectar Supabase</h3><p>Define VITE_SUPABASE_URL y VITE_SUPABASE_KEY. Los pasos están en el README.</p></main>
        : sesion === undefined ? null : sesion ? <Inicio key={sesion} /> : <Entrar />}
      {/* popover: queda encima también cuando hay un cajón abierto */}
      {toast && <div key={toast.k} ref={(e) => { try { if (e && !e.matches(':popover-open')) e.showPopover(); } catch { /* iOS anterior a 17: se muestra igual, sin capa superior */ } }} popover="manual" className={'toast ' + toast.tipo} role="status">{toast.t}</div>}
    </Aviso.Provider>
  );
}
