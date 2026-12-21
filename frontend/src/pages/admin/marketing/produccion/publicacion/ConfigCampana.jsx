import { Input, Segmented, Select, TextArea } from '../../../../../components/standard';
import { useCampo } from '../comun/useCampo';
import { DESTINOS, OBJETIVOS, PAISES, UBICACIONES, cfgDe, esWeb } from './metaPedidos';
import { ponerCfgCampana } from './publicar';

const opciones = (pares) => pares.map(([value, label]) => ({ value, label }));
const METAS_MSJ = [['conversaciones', 'Conversaciones']];
const METAS_WEB = [['lead', 'Leads (píxel)'], ['registro', 'Registro'], ['compra', 'Compra'], ['clics', 'Clics']];
const BOTONES = [['SIGN_UP', 'Registrarte'], ['LEARN_MORE', 'Más información'], ['APPLY_NOW', 'Solicitar'], ['SUBSCRIBE', 'Suscribirte'], ['BOOK_NOW', 'Reservar']];

function Fila({ label, children }) {
    return <div className="prd-cfg__fila"><span>{label}</span><div>{children}</div></div>;
}
function Texto({ valor, onGuardar, area, ...rest }) {
    const campo = useCampo(valor || '', onGuardar);
    return area ? <TextArea {...rest} {...campo} /> : <Input {...rest} {...campo} />;
}

/** La configuración de la campaña elegida: lo que va a Meta. Se guarda en el valor del criterio «Campaña». */
export default function ConfigCampana({ campana }) {
    const c = cfgDe(campana);
    const poner = (cambio) => ponerCfgCampana(campana.id, cambio);
    const web = esWeb(c);
    return (
        <div className="prd-cfg">
            <Fila label="Objetivo"><Select value={c.objetivo} options={opciones(OBJETIVOS)} onChange={(v) => poner({ objetivo: v })} /></Fila>
            <Fila label="Adónde va">
                <Select value={c.destino} options={opciones(DESTINOS)}
                    onChange={(v) => poner({ destino: v, meta: v === 'web' ? 'lead' : 'conversaciones' })} />
            </Fila>
            <Fila label="Optimiza"><Select value={c.meta} options={opciones(web ? METAS_WEB : METAS_MSJ)} onChange={(v) => poner({ meta: v })} /></Fila>
            <Fila label="Presupuesto">
                <span className="prd-cfg__par">
                    <Texto variant="number" valor={String(c.presupuesto ?? '')} onGuardar={(v) => poner({ presupuesto: Number(v) || 0 })} aria-label="Dólares por día" />
                    <span>US$ por día</span>
                    <Segmented size="sm" value={c.nivel} label="Dónde va el presupuesto"
                        options={[{ value: 'conjunto', label: 'Por conjunto' }, { value: 'campana', label: 'Entre todos' }]} onChange={(v) => poner({ nivel: v })} />
                </span>
            </Fila>
            <Fila label="Países"><Select multiple value={c.paises || []} options={PAISES.map((p) => ({ value: p, label: p }))} placeholder="Elegí países" onChange={(v) => poner({ paises: v })} /></Fila>
            <Fila label="Público">
                <span className="prd-cfg__par">
                    <Segmented size="sm" value={c.publico} label="Público"
                        options={[{ value: 'manual', label: 'Lo armo yo' }, { value: 'advantage', label: 'Advantage+' }]} onChange={(v) => poner({ publico: v })} />
                    {c.publico === 'manual' && (
                        <>
                            <Texto variant="number" valor={String(c.edadMin)} onGuardar={(v) => poner({ edadMin: Number(v) || 18 })} aria-label="Edad desde" />
                            <span>a</span>
                            <Texto variant="number" valor={String(c.edadMax)} onGuardar={(v) => poner({ edadMax: Number(v) || 65 })} aria-label="Edad hasta" />
                            <span>años</span>
                        </>
                    )}
                </span>
            </Fila>
            <Fila label="Ubicaciones">
                <span className="prd-cfg__par">
                    <Segmented size="sm" value={c.ubicacion} label="Ubicaciones"
                        options={[{ value: 'manual', label: 'Elijo yo' }, { value: 'advantage', label: 'Advantage+' }]} onChange={(v) => poner({ ubicacion: v })} />
                    {c.ubicacion === 'manual' && <Select multiple value={c.ubic || []} options={opciones(UBICACIONES)} onChange={(v) => poner({ ubic: v })} />}
                </span>
            </Fila>
            <Fila label="Texto principal">
                <Texto area valor={c.adTexto} onGuardar={(v) => poner({ adTexto: v })} placeholder="El texto del anuncio; {PALABRA} se reemplaza por la keyword del conjunto" />
            </Fila>
            {web && (
                <>
                    <Fila label="Título"><Texto valor={c.adTitulo} onGuardar={(v) => poner({ adTitulo: v })} placeholder="Título del anuncio" /></Fila>
                    <Fila label="Link"><Texto valor={c.adLink} onGuardar={(v) => poner({ adLink: v })} placeholder="Si la keyword no tiene sala, este" /></Fila>
                    <Fila label="Botón"><Select value={c.adCta || 'SIGN_UP'} options={opciones(BOTONES)} onChange={(v) => poner({ adCta: v })} /></Fila>
                </>
            )}
        </div>
    );
}
