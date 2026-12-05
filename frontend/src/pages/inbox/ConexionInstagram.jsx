// «Conectar Instagram» en la cabecera del Inbox (ADR-W286). Lo pide Meta para aprobar Human Agent (los 7 días para
// escribir desde Work) y deja cambiar la cuenta sin tocar Railway. El token se renueva solo cada 7 días; si vence
// pronto o falló la renovación, el botón lo avisa. Solo quien edita el Inbox y el revisor de Meta, que conecta una
// cuenta de prueba: se ve su perfil y el Inbox sigue con su token (ADR-W362).
import { useEffect, useState } from 'react';
import { Instagram } from 'lucide-react';
import { Avatar, Button, toast } from '../../components/standard';
import { inboxApi } from './api';

const DIA = 86400000;
const VUELTA = {
    conectado: ['Instagram conectado', 'success'],
    cancelado: ['No se conectó: cancelaste el permiso en Instagram', 'error'],
    vencido: ['Pasaron más de 15 minutos: volvé a tocar Conectar Instagram', 'error'],
    error: ['Instagram no aceptó la conexión. Revisá que la URL de vuelta esté cargada en la app de Meta.', 'error'],
};

export default function ConexionInstagram() {
    const [estado, setEstado] = useState(null);
    const [yendo, setYendo] = useState(false);

    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        const vuelta = params.get('instagram');
        if (vuelta && VUELTA[vuelta]) {
            toast(...VUELTA[vuelta]);
            params.delete('instagram');
            const resto = params.toString();
            window.history.replaceState(null, '', window.location.pathname + (resto ? `?${resto}` : ''));
        }
        inboxApi.conexionInstagram().then(setEstado).catch(() => setEstado(null));
    }, []);

    if (!estado) return null;
    const conectado = estado.origen === 'conexion' || estado.origen === 'prueba';
    const perfil = estado.perfil || {};
    const dias = estado.vence_en ? Math.floor((new Date(estado.vence_en) - Date.now()) / DIA) : null;
    const alerta = !conectado || estado.error || (dias !== null && dias < 14);
    const conectar = async () => {
        setYendo(true);
        try {
            const { url } = await inboxApi.conectarInstagram();
            window.location.href = url;
        } catch (e) {
            toast(e.response?.data?.message || 'No se pudo abrir Instagram', 'error');
            setYendo(false);
        }
    };
    const cuenta = [perfil.nombre, perfil.tipo && `cuenta ${perfil.tipo.toLowerCase()}`].filter(Boolean).join(' · ');
    const tip = estado.prueba
        ? (conectado
            ? `Instagram @${estado.usuario || ''}|${cuenta ? `${cuenta}. ` : ''}Cuenta de prueba: se muestra su perfil y el Inbox sigue con la cuenta de la empresa. Tocalo para conectar otra.`
            : 'Conectar Instagram|Conectá tu cuenta profesional de Instagram para ver su perfil acá. No cambia la cuenta del Inbox.')
        : conectado
            ? `Instagram${estado.usuario ? ` @${estado.usuario}` : ''}|${cuenta ? `${cuenta}. ` : ''}Se renueva solo cada 7 días${dias !== null ? ` · vence en ${dias} días` : ''}${estado.error ? ` · ${estado.error}` : ''}. Tocalo para reconectar.`
            : `Conectar Instagram|Hoy el Inbox usa el token cargado a mano en Railway${estado.error ? ` (${estado.error})` : ''}. Conectalo para que se renueve solo.`;
    const icono = conectado && (perfil.foto || estado.usuario)
        ? <Avatar size="xs" photo={perfil.foto} name={perfil.nombre || estado.usuario} />
        : <Instagram />;
    const texto = conectado
        ? (estado.usuario ? `@${estado.usuario}${perfil.nombre ? ` · ${perfil.nombre}` : ''}` : 'Instagram conectado')
        : 'Conectar Instagram';
    return (
        <Button size="sm" variant={alerta ? 'primary' : undefined} icon={icono} disabled={yendo} onClick={conectar} data-tip={tip}>
            {texto}
        </Button>
    );
}
