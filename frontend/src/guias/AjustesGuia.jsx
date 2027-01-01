// Lo que define cómo funciona una guía (ADR-W660): su plazo, si se practica y qué se mide después.
import { useEffect, useState } from 'react';
import api from '../services/api';
import { Segmented, Select } from '../components/standard';
import { OPCIONES_PRACTICA, escenarioDe } from './practica/escenarios';

const IMPORTANCIA = {
    critica: 'Vence a los 3 días. Al vencer se abre sola y hay que terminarla.',
    normal: 'Vence a los 7 días. Avisa y figura vencida, pero nunca tapa la pantalla.',
};

export default function AjustesGuia({ guia, onChange }) {
    const [medidas, setMedidas] = useState([]);
    useEffect(() => { api.get('/guias/medidas').then((r) => setMedidas(r.data)).catch(() => { }); }, []);
    const medida = medidas.find((m) => m.clave === guia.impacto);
    return (
        <div className="guia-ed-ajustes">
            <div>
                <span>Importancia</span>
                <Segmented radio size="sm" label="Importancia" value={guia.importancia} onChange={(v) => onChange({ importancia: v })}
                    options={[{ value: 'critica', label: 'Crítica' }, { value: 'normal', label: 'Normal' }]} />
                <small>{IMPORTANCIA[guia.importancia]}</small>
            </div>
            <div>
                <span>Práctica</span>
                <Select size="sm" label="Práctica" value={guia.practica || ''} onChange={(v) => onChange({ practica: v })}
                    options={[{ value: '', label: 'Sin práctica: se mira' }, ...OPCIONES_PRACTICA]} />
                <small>{escenarioDe(guia)?.enVivo ? 'Se hace en la cuenta de cada uno. Termina cuando todo quedó conectado.' : guia.practica ? 'Se hace con leads de ejemplo y se evalúa. Cada sección es una misión.' : 'Se termina al llegar al último paso.'}</small>
            </div>
            <div>
                <span>Qué medir después</span>
                <Select size="sm" label="Qué medir después" value={guia.impacto || ''} onChange={(v) => onChange({ impacto: v })}
                    options={[{ value: '', label: 'Nada' }, ...medidas.map((m) => ({ value: m.clave, label: m.titulo }))]} />
                <small>{medida ? `Meta: ${medida.meta} % en los 14 días después de aprobarla.` : 'Compara 14 días antes y después de aprobarla.'}</small>
            </div>
        </div>
    );
}
