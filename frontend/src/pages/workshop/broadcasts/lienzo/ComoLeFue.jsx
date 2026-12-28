// Un mensaje que ya salió: a cuántos les llegó, qué hicieron y quién es cada uno.
import { useEffect, useState } from 'react';
import { AlertTriangle, Check, CheckCheck, Clock, Reply } from 'lucide-react';
import api from '../../../../services/api';
import { useBc } from '../contexto';
import { mensajeDe } from '../../datos/useWorkshopDari';
import { Boton, Hueso, Ico } from '../../piezas';
import { diaHora, miles } from '../revisar';

const ESTADOS = { pendiente: ['En cola', Clock, 't2'], enviado: ['Enviado', Check, 't2'], entregado: ['Le llegó', CheckCheck, 't2'], leido: ['Lo leyó', CheckCheck, 'ok'], respondio: ['Respondió', Reply, 'mg'], fallo: ['No le llegó', AlertTriangle, 'wa'] };
const suma = (env, ...estados) => estados.reduce((n, e) => n + (env[e] || 0), 0);
const TANDA = 60;

export default function ComoLeFue({ p }) {
    const { clase } = useBc();
    const [gente, setGente] = useState(null);
    const [error, setError] = useState('');
    const [ven, setVen] = useState(TANDA);
    const [intento, setIntento] = useState(0);
    const total = suma(p.env, 'enviado', 'entregado', 'leido', 'respondio', 'fallo');
    useEffect(() => {
        let sigue = true;
        setError('');
        api.get(`/whatsapp/talleres/${clase.id}/pasos/${p.paso}`).then((r) => sigue && setGente(r.data.numeros)).catch((e) => sigue && setError(mensajeDe(e, 'No se pudo cargar a quiénes')));
        return () => { sigue = false; };
    }, [clase.id, p.paso, total, intento]);
    if (p.st === 'vencido') return <p className="pr k-prc"><Ico de={AlertTriangle} s /><span>Se pasó la hora sin salir</span></p>;
    const filas = [['Enviados', total], ['Llegaron', suma(p.env, 'entregado', 'leido', 'respondio')], ['Leyeron', suma(p.env, 'leido', 'respondio')], ['Respondieron', suma(p.env, 'respondio')]];
    const falta = suma(p.env, 'pendiente');
    return (
        <>
            <p className="f ok k-fue"><Ico de={Check} s />{p.sigue ? 'Sigue saliendo, por día' : 'Salió'} {p.salio && diaHora(Date.parse(p.salio))}</p>
            <div className="k-2c">
                {filas.map(([t, n]) => <div key={t}><p className="big k-24">{miles(n)}</p><p className="nt">{t}</p><div className="br k-br" style={{ width: `${Math.max(2, (n / (total || 1)) * 100)}%` }} /></div>)}
            </div>
            {(falta > 0 || p.env.fallo > 0) && <p className="nt">{[falta > 0 && `${miles(falta)} en cola`, p.env.fallo > 0 && `${miles(p.env.fallo)} no les llegó`].filter(Boolean).join(', ')}</p>}
            {error && <div className="pr"><span>{error}</span><Boton onClick={() => setIntento((i) => i + 1)}>Probar de nuevo</Boton></div>}
            {!gente && !error && <Hueso n={4} alto="44px" />}
            {gente?.length > 0 && (
                <ul className="k-gen">
                    {gente.slice(0, ven).map((g) => {
                        const [texto, Icono, color] = ESTADOS[g.estado] || ESTADOS.enviado;
                        return <li key={g.telefono}><Ico de={Icono} s className={color} titulo={texto} /><span><b className="el">{g.nombre || `+${g.telefono}`}</b><small className="el">{g.respuesta || g.error || texto}</small></span></li>;
                    })}
                    {gente.length > ven && <li><Boton tono="g" onClick={() => setVen((v) => v + TANDA)}>Ver {Math.min(TANDA, gente.length - ven)} más</Boton></li>}
                </ul>
            )}
        </>
    );
}
