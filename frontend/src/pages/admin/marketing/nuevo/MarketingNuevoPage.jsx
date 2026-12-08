import { useEffect, useMemo } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Panel, Segmented } from '../../../../components/standard';
import { useAuth } from '../../../../contexts/AuthContext';
import { Isotipo } from '../../../comercial/components/Shared';
import AdminMarketingHubPage from '../AdminMarketingHubPage';
import OtrasPage from '../OtrasPage';
import TodosPage from '../TodosPage';
import WorkshopDashboardPage from '../../workshop/WorkshopDashboardPage';
import { ENTRADAS, lugarDe, urlDe } from './entradas';
import '../../../comercial/comercial.css';
import './marketingNuevo.css';

// Learnation Marketing es un iframe a pantalla completa pensado para el dock de Operaciones (ADR-W280): acá va el acceso.
const LearnationMarketing = () => {
    const { user } = useAuth();
    return (
        <div className="dc-shell dc-shell--embebido">
            <Panel className="mkn-lm">
                <h2 className="t-h3">Learnation Marketing</h2>
                <p className="t-sm mut">Creativos, guiones, producción y publicación: el sistema de Mario, igual que hoy.</p>
                {user?.marketing_app
                    ? <Link className="btn btn--cta btn--sm" to="/ops/dashboard?step=marketing">Abrir Learnation Marketing</Link>
                    : <p className="t-cap mut">Tu cuenta no tiene acceso a Learnation Marketing.</p>}
            </Panel>
        </div>
    );
};

const PAGINAS = { todos: TodosPage, setting: AdminMarketingHubPage, workshop: WorkshopDashboardPage, otras: OtrasPage, lm: LearnationMarketing };

const DESTINOS = ENTRADAS.flatMap((e) => e.pestanas.flatMap((p) => (p.vistas || [p]).map((d) => ({
    ...d, e: e.key, p: p.key, v: p.vistas ? d.key : null,
}))));
const coincide = (destino, params) => Object.entries(destino.url).every(([k, v]) => params.get(k) === v);

/**
 * Marketing nuevo (mockup docs/mockups/dock-marketing, ADR-W443): las pantallas de Marketing ordenadas en 5 entradas
 * según para qué se entra (Resumen, Setting, Workshop, Leads, Learnation Marketing). No reemplaza nada: cada lugar abre
 * la pantalla de hoy en su pestaña, con su propia navegación escondida (`.mkn-incrustado`), y el período se comparte.
 */
const MarketingNuevoPage = () => {
    const [params, setParams] = useSearchParams();
    const { entrada, pestana, vista, destino } = lugarDe(params);
    const enOrden = coincide(destino, params);

    // La URL tiene que decir lo que la pantalla de destino lee. Si la pantalla cambió de pestaña por su cuenta
    // (un botón «ir a…»), se sigue a donde fue; si no, se le pone la de este lugar.
    const seguido = useMemo(() => (enOrden ? null
        : DESTINOS.find((d) => d.pagina === destino.pagina && Object.keys(d.url).length && coincide(d, params))), [enOrden, destino, params]);
    useEffect(() => {
        if (enOrden) return;
        if (seguido) {
            const siguiente = new URLSearchParams(params);
            siguiente.set('e', seguido.e);
            siguiente.set('p', seguido.p);
            if (seguido.v) siguiente.set('v', seguido.v); else siguiente.delete('v');
            setParams(siguiente, { replace: true });
        } else {
            setParams(urlDe(params, entrada.key, pestana.key, vista?.key), { replace: true });
        }
    }, [enOrden, seguido, params, setParams, entrada, pestana, vista]);

    const ir = (e, p = null, v = null) => setParams(urlDe(params, e, p, v));
    const Pagina = PAGINAS[destino.pagina];

    return (
        <div className="mkn">
            <div className="dc-shell dc-shell--embebido">
                <header className="mkn-cab">
                    <div className="mkn-id">
                        <Isotipo idGrad="lnGradMarketingNuevo" />
                        <div>
                            <p className="t-eyebrow">Marketing · {entrada.pregunta}</p>
                            <h1 className="t-h1">{entrada.label}</h1>
                        </div>
                    </div>
                    <nav className="mkn-entradas" aria-label="Entradas de Marketing">
                        <Segmented value={entrada.key} onChange={(k) => ir(k)} label="Entradas de Marketing"
                            options={ENTRADAS.map((e) => ({ value: e.key, label: e.label }))} />
                    </nav>
                </header>
                {(entrada.pestanas.length > 1 || pestana.vistas) && (
                    <div className="mkn-pestanas">
                        {entrada.pestanas.length > 1 && (
                            <Segmented value={pestana.key} onChange={(k) => ir(entrada.key, k)} label={`Pestañas de ${entrada.label}`}
                                options={entrada.pestanas.map((p) => ({ value: p.key, label: p.label }))} />
                        )}
                        {pestana.vistas && (
                            <Segmented size="sm" value={vista.key} onChange={(k) => ir(entrada.key, pestana.key, k)} label={`Vistas de ${pestana.label}`}
                                options={pestana.vistas.map((v) => ({ value: v.key, label: v.label }))} />
                        )}
                    </div>
                )}
            </div>
            {/* Hasta que la URL diga lo de este lugar no se pinta: la pantalla leería otra pestaña y recordaría esa. */}
            <div className="mkn-incrustado">{enOrden && <Pagina key={destino.pagina} />}</div>
        </div>
    );
};

export default MarketingNuevoPage;
