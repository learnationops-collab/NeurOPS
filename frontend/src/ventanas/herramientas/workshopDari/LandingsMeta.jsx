// Las landings con anuncios activos en Meta y a qué grupo manda cada una (ADR-W678). El servidor abre la página real: si
// tiene un link propio, cambiar el grupo en Work no la toca, y eso es lo que Dari tiene que poder ver.
import { AlertTriangle, Check, ExternalLink, RefreshCw } from 'lucide-react';
import { IconButton } from '../../../components/standard';
import { CopiarLink, corto } from './LinksActivos';
import { horaEn, ZONA_TALLER } from './useWorkshopDari';

const QUE_TIENE = {
    fijo: 'tiene un link fijo, que no cambia desde Work',
    sin_boton: 'no tiene botón al grupo',
    caida: 'no abre',
    ajena: 'no es nuestra: no se puede revisar',
};

export const queTiene = (l) => QUE_TIENE[l.estado] || 'no tiene ningún grupo cargado';
const estaMal = (l) => l.estado !== 'ok' || !l.link;
export const landingsMal = (datos) => (datos?.landings || []).filter(estaMal);

const mayuscula = (texto) => texto[0].toUpperCase() + texto.slice(1);

function Destino({ l }) {
    if (!estaMal(l)) {
        return <small>Manda a {corto(l.link)}{l.grupos_propios > 0 && `, salvo ${l.grupos_propios} ${l.grupos_propios === 1 ? 'conjunto' : 'conjuntos'} con grupo propio`}</small>;
    }
    return <small>{mayuscula(queTiene(l))}{l.link && `: ${corto(l.link)}`}</small>;
}

export default function LandingsMeta({ landings: datos, revisando, onRevisar }) {
    const lista = datos?.landings;
    const vacio = datos?.error || (!lista ? 'Revisando las landings…' : !lista.length ? 'Ningún anuncio activo lleva a una landing' : '');
    return (
        <section className="tb-la" aria-label="Landings activas en Meta" aria-busy={revisando}>
            <header className="tb-lm-cab">
                <h2>Landings activas en Meta</h2>
                {datos?.revisadas_at && <small>Revisadas a las {horaEn(datos.revisadas_at, ZONA_TALLER)}</small>}
                <IconButton size="sm" className={revisando ? 'tb-gira' : undefined} label="Revisar ahora" icon={<RefreshCw />} disabled={revisando} onClick={onRevisar} />
            </header>
            {vacio ? <p className="tb-nota">{vacio}</p> : (
                <ul>
                    {lista.map((l) => (
                        <li key={l.url} className={estaMal(l) ? 'tb-la--mal' : undefined}>
                            {estaMal(l) ? <AlertTriangle aria-hidden="true" /> : <Check aria-hidden="true" />}
                            <div>
                                <p><b>{l.ruta}</b><span className="tb-nota">{l.anuncios} {l.anuncios === 1 ? 'anuncio' : 'anuncios'}</span></p>
                                <Destino l={l} />
                            </div>
                            <CopiarLink nombre={l.ruta} url={l.url} />
                            <IconButton size="sm" label={`Abrir: ${l.ruta}`} icon={<ExternalLink />} onClick={() => window.open(l.url, '_blank', 'noopener')} />
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
