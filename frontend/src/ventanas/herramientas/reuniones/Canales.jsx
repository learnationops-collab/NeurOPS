// A qué canal del chat avisa Learnito lo que sale de cada serie de reuniones (admin). Sin elegir, a Equipo.
import { useEffect, useState } from 'react';
import api from '../../../services/api';
import { EmptyState, Select, Skeleton, SkeletonPanel, toast } from '../../../components/standard';
import { fechaCorta } from './filtros';
import { mensajeDe } from './useReuniones';

export default function Canales() {
    const [datos, setDatos] = useState(null);
    useEffect(() => {
        api.get('/reuniones-learnito/canales', { skipBugReport: true })
            .then(({ data }) => setDatos(data))
            .catch((e) => toast(mensajeDe(e, 'No se pudieron cargar las series.'), 'error'));
    }, []);
    if (!datos) return <Skeleton label="Cargando las series…"><SkeletonPanel rows={5} rowHeight={48} /></Skeleton>;
    if (!datos.series.length) return <EmptyState title="Sin reuniones del equipo">En los últimos 60 días no hubo notas de reuniones del equipo.</EmptyState>;

    const elegir = async (serie, canal) => {
        const antes = datos;
        setDatos(d => ({ ...d, series: d.series.map(s => (s.serie === serie ? { ...s, canal } : s)) }));
        try {
            await api.put('/reuniones-learnito/canales', { serie, canal }, { skipBugReport: true });
            toast(`${serie}: avisa en ${datos.opciones.find(o => o.valor === canal)?.texto}`, 'success');
        } catch (e) {
            setDatos(antes);
            toast(mensajeDe(e, 'No se pudo guardar.'), 'error');
        }
    };

    return (
        <div className="rl-canales">
            <p className="rl-cita">Lo que sale de una reunión grupal lo manda Learnito a este canal. Un Loom se responde donde se pegó.</p>
            <div className="rl-tabla">
                {datos.series.map(s => (
                    <div key={s.serie} className="rl-fila rl-fila--canal">
                        <span className="rl-fila-t">{s.serie}</span>
                        <span className="rl-cita">{s.notas} notas · la última {fechaCorta(s.ultima)}</span>
                        <Select size="sm" value={s.canal} onChange={(v) => elegir(s.serie, v)} label={`Canal de ${s.serie}`}
                            options={datos.opciones.map(o => ({ value: o.valor, label: o.texto }))} />
                    </div>
                ))}
            </div>
        </div>
    );
}
