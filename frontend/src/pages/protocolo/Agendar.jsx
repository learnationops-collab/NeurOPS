// Agendar la call con Thalamus desde el protocolo: con quién y a qué hora, con los mismos pasos y horarios libres de
// «Reprogramar» en la ficha (PasoPersona y PasoHorario). Es OTRA llamada: no pisa el resultado de la anterior.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Briefcase, Headphones, Hourglass } from 'lucide-react';
import { IconButton, Modal, ModalHeader, Segmented, Select } from '../../components/standard';
import { IsoThalamus } from '../../components/logos/LogosSistemas';
import api from '../../services/api';
import { mensajeDeError } from '../../components/ficha/fichaApi';
import PasoPersona from '../../components/ficha/tabs/confirmacion/PasoPersona';
import PasoHorario from '../../components/ficha/tabs/confirmacion/PasoHorario';
import Bandera from '../../components/ficha/tabs/confirmacion/Bandera';
import {
    ANTICIPACIONES, CUALQUIERA, ciudad, coloresDe, conAnticipacion, guardarAnticipacion, leerAnticipacion, libresPorHorario, quienToma,
} from '../../components/ficha/tabs/confirmacion/reprogramar';
import '../../components/ficha/tabs/confirmacion/reprogramar.css';

export default function Agendar({ caso, onAgendar, onCerrar }) {
    const [paso, setPaso] = useState(0);
    const [pedido, setPedido] = useState(null);
    const [datos, setDatos] = useState(null);
    const [elegida, setElegida] = useState(null);
    const [cuando, setCuando] = useState(null);
    const [quien, setQuien] = useState(null);
    const [tzLead, setTzLead] = useState(null);
    const [anticipacion, setAnticipacion] = useState(leerAnticipacion);
    const [guardando, setGuardando] = useState(false);
    const [error, setError] = useState(null);
    const espera = useRef(null);

    useEffect(() => {
        let vivo = true;
        api.get(`/ficha/${caso.appointment_id}/reprogramar/opciones`, { params: pedido ? { rol: pedido } : {} })
            .then((res) => {
                if (!vivo) return;
                const d = res.data || {};
                setDatos(d);
                setTzLead((t) => t || d.zona_lead?.tz || null);
                setElegida((d.horarios_por_persona?.[String(d.actual_id)] || []).length > 0 ? d.actual_id : CUALQUIERA);
            })
            .catch((e) => vivo && setDatos({ error: e?.response?.status === 403 ? 'Tu rol no puede agendar llamadas.' : 'No se pudieron traer los horarios. Cerrá y volvé a intentar.' }));
        return () => { vivo = false; };
    }, [caso.appointment_id, pedido]);
    useEffect(() => () => window.clearTimeout(espera.current), []);

    const rol = pedido || datos?.rol;
    const cargandoGrupo = !!pedido && datos?.rol !== pedido;
    const porPersona = useMemo(() => conAnticipacion(datos?.horarios_por_persona, anticipacion), [datos, anticipacion]);
    const personas = datos?.personas || [];
    const persona = (id) => personas.find((p) => p.id === id) || { nombre: '', tz: tzLead };
    const mapa = useMemo(() => libresPorHorario(porPersona, elegida), [porPersona, elegida]);
    const totalGrupo = useMemo(() => Object.keys(libresPorHorario(porPersona, CUALQUIERA)).length, [porPersona]);
    const lead = tzLead || 'UTC';
    const zonas = datos?.zonas || [];
    const colores = useMemo(() => coloresDe(personas), [datos]); // eslint-disable-line react-hooks/exhaustive-deps
    const colorDe = (id) => colores[id] || 'var(--idle)';
    const paisDe = (tz) => zonas.find((z) => z.tz === tz)?.pais;

    const elegirPersona = (p) => {
        setElegida(p); setCuando(null); setQuien(null);
        espera.current = window.setTimeout(() => setPaso(1), 200);
    };
    const elegirHora = (iso) => {
        setCuando(iso);
        setQuien(elegida === CUALQUIERA ? quienToma(mapa[iso], datos.actual_id, porPersona) : elegida);
    };
    const cambiarAnticipacion = (m) => {
        setAnticipacion(m); guardarAnticipacion(m);
        if (cuando && new Date(cuando).getTime() < Date.now() + m * 60000) { setCuando(null); setQuien(null); }
    };
    const confirmar = async () => {
        if (!cuando || !quien || guardando) return;
        setGuardando(true); setError(null);
        try {
            await onAgendar(caso, { fecha: new Date(cuando).toISOString().slice(0, 19), closer_id: quien });
            onCerrar();
        } catch (e) { setError(mensajeDeError(e)); setGuardando(false); }
    };

    const listo = datos && !datos.error;
    return (
        <Modal onClose={onCerrar} className="pt-agendar" labelledBy="pt-agendar-t">
            <ModalHeader titleId="pt-agendar-t" size="lg" onClose={onCerrar} title="Agendar call" subtitle={caso.nombre}
                icon={paso === 1
                    ? <IconButton label="Volver a elegir con quién" icon={<ArrowLeft size={17} />} onClick={() => setPaso(0)} />
                    : <IsoThalamus size={36} titulo="Thalamus" />}>
                {listo && paso === 0 && (
                    <Segmented size="sm" radio label="Grupo" value={rol} onChange={(r) => { if (r !== rol) { setCuando(null); setQuien(null); setPedido(r); } }}
                        options={[{ value: 'closer', label: 'Closers', icon: <Briefcase size={14} /> }, { value: 'triage', label: 'Triage', icon: <Headphones size={14} /> }]} />
                )}
                {listo && paso === 1 && (
                    <div className="rp-controles">
                        <div className="rp-control">
                            <span className="rp-control-rot">Lead:</span>
                            <Select size="sm" label="Hora del lead" value={lead} onChange={setTzLead}
                                options={[...(zonas.some((z) => z.tz === lead) ? [] : [{ value: lead, label: ciudad(lead) }]),
                                    ...zonas.map((z) => ({ value: z.tz, icon: <Bandera c={z.pais} />, label: z.nombre }))]} />
                        </div>
                        <div className="rp-control">
                            <span className="rp-control-rot"><Hourglass size={14} />Espera:</span>
                            <Segmented size="sm" radio label="Anticipación mínima" value={anticipacion} onChange={cambiarAnticipacion} options={ANTICIPACIONES} />
                        </div>
                    </div>
                )}
            </ModalHeader>
            <div className="pt-agendar-cuerpo">
                {datos === null && <div className="rp-cargando" role="status"><span className="rp-pulso" aria-hidden="true" />Buscando horarios libres…</div>}
                {datos?.error && <p className="pt-agendar-error" role="alert">{datos.error}</p>}
                {listo && paso === 0 && (
                    <div style={{ opacity: cargandoGrupo ? 0.5 : 1, transition: 'opacity .2s' }}>
                        <PasoPersona rol={rol} personas={personas} porPersona={porPersona} actualId={datos.actual_id} elegida={elegida}
                            onElegir={elegirPersona} totalGrupo={totalGrupo} paisDe={paisDe} colorDe={colorDe} />
                    </div>
                )}
                {listo && paso === 1 && (
                    <PasoHorario mapa={mapa} tzLead={lead} persona={persona} colorDe={colorDe} cuando={cuando} onCuando={elegirHora}
                        quien={quien} onQuien={setQuien} paisDe={paisDe} rotuloSiguiente={guardando ? 'Agendando…' : 'Agendar'}
                        onSiguiente={cuando && quien ? confirmar : null} />
                )}
                {error && <p className="pt-agendar-error" role="alert">{error}</p>}
            </div>
        </Modal>
    );
}
