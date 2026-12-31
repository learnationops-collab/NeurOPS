import { useState } from 'react';
import { Table2, Waypoints } from 'lucide-react';
import { Panel, PanelCab, Tabs, Vacio } from '../../../comercial/components/PiezasAnalizar';
import { num } from '../setting-analizar/cuentas';
import FlujoPaises from './FlujoPaises';
import TablaPaises from './TablaPaises';
import { lecturaPaises, unirPaises } from './datos';

const GUARDADO = 'mk_ws_paises_vista';
const leerVista = () => { try { return localStorage.getItem(GUARDADO) === 'tabla' ? 'tabla' : 'flujo'; } catch { return 'flujo'; } };

/**
 * Del anuncio a la venta, por país (Mario, 31/12/2026): el público de Meta contra el que entra a la clase, el que agenda, el que
 * se presenta y el que compra. En flujo (cada país, una cinta) o en tabla; queda la última elegida. Cada columna suma lo mismo que su tarjeta. `meta`: null
 * mientras Meta responde; `errorMeta`: su aviso.
 */
const PaisesWorkshop = ({ filas: deWork, meta, errorMeta, conPais, enClase, ver }) => {
    const [vista, setVista] = useState(leerVista);
    const elegir = (v) => { setVista(v); try { localStorage.setItem(GUARDADO, v); } catch { /* sin almacenamiento: vale solo por esta vez */ } };
    const filas = unirPaises(deWork, meta);
    const lectura = lecturaPaises(filas);
    return (
        <Panel id="p-ws-paises" cab={
            <PanelCab titulo="Del anuncio a la venta, por país" ayuda={`Qué parte de cada paso trae cada país. Gasto y leads: dónde mostró Meta los anuncios de Workshop. El resto, por el código del WhatsApp de la persona, así que alguien con número de Perú que vive en Estados Unidos figura en Perú. En la clase: Meet solo da el nombre, y se conoce el país de ${num(conPais)} de ${num(enClase)} personas; los demás van en «Sin país». Reconoce más a quien después agendó. Show up: personas que se presentaron a la llamada con un closer (el triage no entra), por la fecha de la llamada. ROAS: new cash ÷ gasto. En la tabla, cada título ordena.`}>
                <Tabs valor={vista} onChange={elegir} aria="Vista por país" ops={[['flujo', 'Flujo', Waypoints], ['tabla', 'Tabla', Table2]]} />
            </PanelCab>
        }>
            {!filas.length ? <Vacio texto="Sin agendas ni gasto de Workshop en el período." /> : (
                <>
                    {vista === 'flujo' ? <FlujoPaises filas={filas} conMeta={Boolean(meta)} ver={ver} />
                        : <TablaPaises filas={filas} meta={meta} esperando={!meta && !errorMeta} ver={ver} />}
                    {errorMeta && <p className="t-cap mut" role="status">{errorMeta}</p>}
                    {lectura && <div className="sa-lectura"><b>{lectura.fuerte}</b> {lectura.resto}</div>}
                </>
            )}
        </Panel>
    );
};

export default PaisesWorkshop;
