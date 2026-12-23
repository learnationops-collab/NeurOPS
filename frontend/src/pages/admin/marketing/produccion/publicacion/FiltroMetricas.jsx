import { Filter } from 'lucide-react';
import { IconButton, Input, Segmented, Switch } from '../../../../../components/standard';
import Panel from '../tabla/Panel';
import { SIN_FILTROS, cuantosFiltros } from './filtrosMetricas';

const NIVELES = [['camp', 'Campañas'], ['conj', 'Conjuntos'], ['ad', 'Anuncios']];
const ESTADOS = [{ value: 'todos', label: 'Todos' }, { value: 'activos', label: 'Activos' }, { value: 'inactivos', label: 'Apagados' }];

/** Estado por nivel, solo lo que gastó y buscar por nombre. Se aplican al toque. */
export default function FiltroMetricas({ valor, onCambio }) {
    const n = cuantosFiltros(valor);
    const poner = (x) => onCambio({ ...valor, ...x });
    return (
        <Panel titulo="Filtros" ancho={360}
            boton={(p) => <><IconButton size="md" label="Filtros" data-tip="Filtros" icon={<Filter size={16} aria-hidden="true" />} {...p} />{n > 0 && <i className="prd-ajustes__n">{n}</i>}</>}>
            {() => (
                <div className="prd-filtros">
                    <Input autoFocus value={valor.q} aria-label="Buscar" placeholder="Buscar campaña, conjunto o anuncio" onChange={(e) => poner({ q: e.target.value })} />
                    {NIVELES.map(([k, t]) => <div key={k}><span>{t}</span><Segmented size="sm" label={t} value={valor[k]} options={ESTADOS} onChange={(v) => poner({ [k]: v })} /></div>)}
                    <div><span>Solo lo que gastó en el período</span><Switch label="Solo lo que gastó en el período" checked={valor.gasto} onChange={(v) => poner({ gasto: v })} /></div>
                    <button type="button" className="prd-ren is-plano" disabled={!n} onClick={() => onCambio(SIN_FILTROS)}><span>Limpiar</span></button>
                </div>
            )}
        </Panel>
    );
}
