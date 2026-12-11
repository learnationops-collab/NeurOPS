// Lo que propone Learnito de una 1:1 (no va al chat): se edita, se crea en Leadership (a nombre de quien confirma; para
// otro, como pedido) o se descarta.
import { useState } from 'react';
import { Button, Input, Select, TextArea } from '../../../components/standard';

function Propuesta({ t, equipo, accion, haciendo }) {
    const [titulo, setTitulo] = useState(t.titulo || '');
    const [listo, setListo] = useState(t.listo || '');
    const [hace, setHace] = useState(t.hace || '');
    return (
        <div className="rl-prop">
            <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} aria-label="Título" className="rl-prop-t" />
            <p className="rl-rotulo">Lista cuando</p>
            <TextArea value={listo} onChange={(e) => setListo(e.target.value)} aria-label="Lista cuando" />
            {t.cita && <p className="rl-cita">{t.minuto && <span className="rl-marca">{t.minuto}</span>}{t.cita}</p>}
            <div className="rl-prop-pie">
                <Select size="sm" value={hace} onChange={setHace} label="Quién la hace" placeholder="¿Quién la hace?"
                    options={equipo.map(p => ({ value: p.email, label: p.nombre }))} />
                {t.fecha && <span className="rl-cita">Para el {t.fecha}</span>}
                <span className="rl-acc">
                    <Button variant="ghost" disabled={haciendo} onClick={() => accion({ accion: 'descartar_propuesta', tarea: t.k }, 'Descartada')}>Descartar</Button>
                    <Button variant="primary" disabled={haciendo || !titulo.trim() || !hace}
                        onClick={() => accion({ accion: 'crear_propuesta', tarea: t.k, cambios: { titulo, listo, hace } }, 'Creada en Leadership')}>Crear en Leadership</Button>
                </span>
            </div>
        </div>
    );
}

export default function Propuestas({ propuestas, equipo, accion, haciendo }) {
    return (
        <section>
            <p className="rl-rotulo">Lo que propone Learnito</p>
            <div className="rl-props">
                {propuestas.map(t => <Propuesta key={t.k} t={t} equipo={equipo} accion={accion} haciendo={haciendo} />)}
            </div>
        </section>
    );
}
