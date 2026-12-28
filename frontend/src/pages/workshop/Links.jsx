// Links: los de la clase, siempre a la vista para copiarlos o cambiarlos, y las landings con anuncios activos en Meta.
import { AlertTriangle, Check, Clock, Copy, ExternalLink, LayoutTemplate, Megaphone, Pencil, RefreshCw } from 'lucide-react';
import { useWk } from './contexto';
import { Boton, Hueso, Ico, Vacio, plural } from './piezas';
import { abrir, copiar, corto, destinoDe, landingMal, linksDe } from './datos/links';
import { ZONA_TALLER, horaEn } from './datos/useWorkshopDari';

function Acciones({ nombre, url }) {
    if (!url) return <><span /><span /></>;
    return <><Boton Icono={Copy} etiqueta={`Copiar ${nombre}`} onClick={() => copiar(url)} /><Boton Icono={ExternalLink} etiqueta={`Abrir ${nombre}`} onClick={() => abrir(url)} /></>;
}

export default function Links() {
    const { datos, landings, revisando, revisarLandings, abrirCajon } = useWk();
    const links = linksDe(datos);
    const lista = landings?.landings;
    const tope = Math.max(1, ...(lista || []).map((l) => l.anuncios));
    return (
        <main className="main lin">
            <section className="pn sc lin-c">
                <div className="f lin-h"><h2>Links activos</h2><span className="k-sp" /><Boton Icono={Pencil} onClick={() => abrirCajon('clase')}>Cambiar</Boton></div>
                {links.map((l) => (
                    <div key={l.nombre} className="ln">
                        <Ico de={l.mal ? AlertTriangle : Check} className={l.mal ? 'wa' : 'ok'} />
                        <div><p className="ln-n">{l.nombre}</p>{l.url && <p className="el ln-u" title={l.url}>{corto(l.url)}</p>}<p className={`sm ${l.mal ? 'wa' : 't2'}`}>{l.estado}</p></div>
                        <Acciones nombre={l.nombre} url={l.url} />
                    </div>
                ))}
            </section>
            <section className="pn sc lin-c" aria-busy={revisando}>
                <div className="f lin-h">
                    <h2>Landings en Meta</h2>
                    {landings?.revisadas_at && <span className="t2 f sm" data-tip="Última revisión"><Ico de={Clock} s />{horaEn(landings.revisadas_at, ZONA_TALLER)}</span>}
                    <span className="k-sp" /><Boton Icono={RefreshCw} className={revisando ? 'gira' : ''} disabled={revisando} onClick={revisarLandings}>Revisar</Boton>
                </div>
                {!lista && !landings?.error && <Hueso n={5} alto="72px" />}
                {landings?.error && <Vacio Icono={AlertTriangle} titulo={landings.error} detalle="Probá con «Revisar»" />}
                {lista?.length === 0 && <Vacio Icono={LayoutTemplate} titulo="Sin landings activas" detalle="Ningún anuncio prendido lleva a una página" />}
                {(lista || []).map((l) => {
                    const mal = landingMal(l);
                    return (
                        <div key={l.url} className="ln">
                            <Ico de={mal ? AlertTriangle : Check} className={mal ? 'wa' : 'ok'} />
                            <div>
                                <p className="f"><b className="el ln-n">{l.ruta}</b><span className="t2 f sm"><Ico de={Megaphone} s />{plural(l.anuncios, 'anuncio')}</span></p>
                                <div className="br" style={{ width: `${(l.anuncios / tope) * 100}%` }} /><p className={`sm el ${mal ? 'wa' : 't2'}`} title={destinoDe(l)}>{destinoDe(l)}</p>
                            </div>
                            <Acciones nombre={l.ruta} url={l.url} />
                        </div>
                    );
                })}
            </section>
        </main>
    );
}
