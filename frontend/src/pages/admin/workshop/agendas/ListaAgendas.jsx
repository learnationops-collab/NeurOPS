import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import toast from 'react-hot-toast';
import FichaLeadModal from '../../../../components/ficha/FichaLeadModal';
import { useAuth } from '../../../../contexts/AuthContext';
import Revisar from '../../../comercial/components/Revisar';
import '../../../comercial/comercial.css';
import './agendas.css';

// El director de marketing abre la ficha desde el 03/11/2026 (solo la lee: ver `ROLES_SOLO_LECTURA` en `app/api/ficha`).
const ROLES_CON_FICHA = ['admin', 'operator', 'director_marketing'];
const SIN_FUNCION = () => {};

/**
 * Filas de agendas de Workshop en la MISMA lista de Revisar que usan Closing y la Dirección Comercial, con la ficha
 * del lead al tocar una fila. `filas` en null = cargando. `encabezado` va arriba de la lista (un resumen).
 * `onFicha(abierta)` avisa si hay una ficha abierta (la ventana no se cierra con Escape mientras tanto).
 */
const ListaAgendas = ({ filas, titulo, fallo = false, onRecargar = SIN_FUNCION, encabezado = null, onFicha = null }) => {
    const { user } = useAuth();
    const [fila, setFila] = useState(null);
    const conFicha = ROLES_CON_FICHA.includes(user?.role);
    useEffect(() => { onFicha?.(Boolean(fila)); }, [fila, onFicha]);

    const abrir = (f) => {
        if (f.sin_cita) {
            toast('Esta persona está en el libro de agendas, pero no tiene cita con un closer todavía.');
        } else if (!conFicha) {
            toast('Tu rol no abre la ficha del lead desde acá.');
        } else {
            setFila(f);
        }
    };

    return (
        <>
            <div className="dc-shell dc-shell--embebido agm">
                {encabezado}
                <Revisar tabla="agendas" setTabla={SIN_FUNCION} tablas={['agendas']} rol="closers"
                    datos={filas && { filas, dates: null }} cargando={false} fallo={fallo}
                    onRecargar={onRecargar} basis="meet" setBasis={null} alcance={titulo} conTodas
                    filtroInicial={null} onOlvidarFiltro={SIN_FUNCION} onAbrirFila={abrir} />
            </div>
            {/* La ficha no tiene portal y su velo (z 90) quedaría debajo de la ventana (z 170) o del panel: sale a `body`
                dentro de un contexto de apilado por encima de ambos y por debajo del widget de bugs. */}
            {fila && createPortal(
                <div style={{ position: 'relative', zIndex: 175 }}>
                    <FichaLeadModal appointmentId={fila.id} soloLectura onCerrar={() => setFila(null)} />
                </div>,
                document.body,
            )}
        </>
    );
};

export default ListaAgendas;
