// «Nuevo» del Embudo (ADR-W615): un mensaje para Dari (lo pega en el grupo) o uno automático (sale solo). Un
// automático a todos los anotados es una plantilla de Meta: se manda a aprobar al crearla.
import { useRef, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { Button, Chip, FieldError, Input, Modal, ModalHeader, Segmented, Select, TextArea } from '../../../../components/standard';
import { GRUPOS, VARIABLES, aMinuto, diaLargo, hhmm, textoParaMeta } from './embudoApi';

const CATEGORIAS = [{ value: 'marketing', label: 'Marketing' }, { value: 'utility', label: 'Utilidad' }];

export default function ModalNuevo({ semana, inicial, onCerrar, onCrear }) {
    const [f, setF] = useState({ tipo: 'dari', a_quien: 'respondio', grupo: 'ambos', categoria: 'marketing', titulo: '', texto: '', plantilla: '', ...inicial });
    const [error, setError] = useState('');
    const [ocupado, setOcupado] = useState(false);
    const texto = useRef(null);
    const poner = (k, v) => setF((x) => ({ ...x, [k]: v }));
    const auto = f.tipo === 'auto', plantilla = auto && f.a_quien === 'todos';

    const insertar = (v) => {
        const t = texto.current, i = t?.selectionStart ?? f.texto.length, j = t?.selectionEnd ?? i;
        poner('texto', f.texto.slice(0, i) + `{${v}}` + f.texto.slice(j));
        requestAnimationFrame(() => { if (t) { t.focus(); t.selectionStart = t.selectionEnd = i + v.length + 2; } });
    };

    const crear = async () => {
        if (!f.texto.trim()) { setError('Falta el texto'); return; }
        if (plantilla && !/^[a-z0-9_]{3,60}$/.test(f.plantilla)) { setError('El nombre de la plantilla va en minúsculas, números y guiones bajos'); return; }
        setOcupado(true); setError('');
        try { await onCrear(f); } catch (e) { setError(e?.response?.data?.message || 'No se pudo crear'); setOcupado(false); }
    };

    return (
        <Modal onClose={onCerrar} className="emb-modal" labelledBy="emb-nuevo-t">
            <ModalHeader title="Nuevo" titleId="emb-nuevo-t" onClose={onCerrar} />
            <div className="emb-modal__cuerpo">
                <div className="emb-tipos" role="radiogroup" aria-label="Qué mensaje">
                    {[
                        { v: 'dari', Icono: MessageCircle, t: 'Mensaje para Dari', d: 'Le aparece a su hora en su semana: lo copia y lo pega en el grupo.', c: 'var(--emb-dari)' },
                        { v: 'auto', Icono: Send, t: 'Mensaje automático', d: 'Sale solo por WhatsApp a los anotados, a su hora.', c: 'var(--emb-auto)' },
                    ].map(({ v, Icono, t, d, c }) => (
                        <button key={v} type="button" role="radio" aria-checked={f.tipo === v} className={`emb-tipo${f.tipo === v ? ' is-on' : ''}`}
                            style={{ '--c': c }} onClick={() => poner('tipo', v)}>
                            <Icono aria-hidden="true" /><b>{t}</b><span>{d}</span>
                        </button>
                    ))}
                </div>

                <div className="emb-campos">
                    <label className="emb-campo emb-campo--ancho"><span>Título (solo lo ves vos)</span>
                        <Input value={f.titulo} onChange={(e) => poner('titulo', e.target.value)} placeholder="Ej.: Caso 7 · Lucía" maxLength={60} /></label>
                    <label className="emb-campo"><span>Día</span>
                        <Select value={String(f.dia)} onChange={(v) => poner('dia', Number(v))} label="Día"
                            options={semana.dias.map((d) => ({ value: String(d.dia), label: diaLargo(d.fecha) }))} /></label>
                    <label className="emb-campo"><span>Hora</span>
                        <Input type="time" value={hhmm(f.minuto)} onChange={(e) => e.target.value && poner('minuto', aMinuto(e.target.value))} /></label>
                    {!auto && <label className="emb-campo"><span>Grupo</span>
                        <Select value={f.grupo} onChange={(v) => poner('grupo', v)} label="Grupo" options={GRUPOS} /></label>}
                </div>

                {auto && (
                    <Segmented value={f.a_quien} onChange={(v) => poner('a_quien', v)} label="A quién" radio
                        options={[{ value: 'respondio', label: 'Solo a quien respondió' }, { value: 'todos', label: 'A todos los anotados' }]} />
                )}
                {auto && <p className="emb-nota">{plantilla
                    ? 'Es una plantilla de Meta: hay que esperar que la aprueben (de minutos a un día) y después activarla.'
                    : 'A quien tocó «Darme acceso» en la invitación. Texto libre: no pasa por Meta y sale con los demás.'}</p>}

                {plantilla && (
                    <div className="emb-campos">
                        <label className="emb-campo emb-campo--doble"><span>Nombre de la plantilla</span>
                            <Input value={f.plantilla} onChange={(e) => poner('plantilla', e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'))} placeholder="workshop_recordatorio_3h" /></label>
                        <label className="emb-campo"><span>Categoría</span>
                            <Select value={f.categoria} onChange={(v) => poner('categoria', v)} label="Categoría" options={CATEGORIAS} /></label>
                    </div>
                )}

                <label className="emb-campo"><span>Texto</span>
                    <TextArea ref={texto} value={f.texto} onChange={(e) => poner('texto', e.target.value)} placeholder={auto ? 'Hola {nombre}, …' : 'Hoy a las {hora} arrancamos…'} className="emb-texto" /></label>
                <div className="emb-vars">
                    <span>Insertar</span>
                    {VARIABLES.filter((v) => (auto ? v !== 'grupo' : !['nombre', 'grupo'].includes(v))).map((v) => (
                        <Chip key={v} as="button" onClick={() => insertar(v)}>{`{${v}}`}</Chip>
                    ))}
                </div>
                {plantilla && f.texto.trim() && (
                    <div className="emb-campo"><span>Así la recibe Meta</span><p className="emb-previa">{textoParaMeta(f.texto)}</p></div>
                )}
                {error && <FieldError>{error}</FieldError>}
            </div>
            <div className="emb-modal__pie">
                <Button onClick={onCerrar}>Cancelar</Button>
                <Button variant="primary" disabled={ocupado} onClick={crear}>{plantilla ? 'Crear y mandar a Meta' : 'Crear'}</Button>
            </div>
        </Modal>
    );
}
