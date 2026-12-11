// Paso 5 (ADR-W522): quién contesta (setting o triage) y qué flujo arranca cuando la persona responde. Con flujo, la
// plantilla hace de primer mensaje: si el botón que toca está también en el primer mensaje del flujo, sigue desde ahí.
import { Ban, GitBranch, Headphones, Users, Workflow } from 'lucide-react';
import { Chip, Skeleton, SkeletonBlock, toast } from '../../../components/standard';
import { Opcion } from './PasoQuien';
import { mensajeDe, useFuentes } from './useBroadcasts';

const QUIENES = [
    { key: 'setting', Icono: Users, t: 'Setting', s: 'Al setter con menos chats nuevos de WhatsApp en 24 h' },
    { key: 'triage', Icono: Headphones, t: 'Triage', s: 'A triage, que confirma y agenda' },
];
const AZUL = 'var(--ln-info, #3b7dd8)';

export default function PasoContesta({ b, abierto }) {
    const { flujos } = useFuentes('flujos');
    const guardar = (cambios) => abierto.guardar(cambios).catch((e) => toast(mensajeDe(e, 'No se pudo guardar'), 'error'));
    const quien = b.contesta === 'triage' ? 'triage' : 'su setter';
    return (
        <div className="bwz-col">
            <h2 className="bwz-q">¿Quién contesta y qué pasa cuando responden?</h2>
            <p className="bwz-hint">Las respuestas entran al Inbox en WhatsApp › Broadcast › {b.nombre}, en la bandeja de quien elijas. Si hay flujo, arranca solo apenas contestan y la persona retoma cuando hace falta.</p>
            <div className="bwz-opts bwz-opts--2">
                {QUIENES.map((q) => (
                    <Opcion key={q.key} on={b.contesta === q.key} Icono={q.Icono} t={q.t} s={q.s} onClick={() => guardar({ contesta: q.key })} />
                ))}
            </div>
            <span className="bwz-lbl bwz-lbl--sep">El flujo</span>
            <div className="bwz-split">
                {flujos == null ? (
                    <Skeleton label="Cargando los flujos…" className="bwz-opts bwz-opts--2">
                        {[0, 1, 2, 3].map((k) => <SkeletonBlock key={k} width="100%" height={72} radius={16} step={k} />)}
                    </Skeleton>
                ) : (
                    <div className="bwz-opts bwz-opts--2 bwz-flujos">
                        <Opcion on={!b.flujo} Icono={Ban} t="Sin flujo" s="Contesta una persona" color={AZUL} onClick={() => guardar({ flujo_id: null })} />
                        {flujos.map((f) => (
                            <Opcion key={f.id} on={b.flujo?.id === f.id} Icono={Workflow} t={f.nombre} color={AZUL}
                                s={f.estado === 'activo' ? 'Activo' : 'Publicado'} onClick={() => guardar({ flujo_id: f.id })} />
                        ))}
                    </div>
                )}
                <aside className="bwz-aside">
                    <span className="bwz-lbl">{b.flujo ? 'Así sigue' : 'Sin flujo'}</span>
                    {b.flujo ? (
                        <>
                            <span className="bwz-paso-flujo"><Chip subtle color={AZUL} icon={<GitBranch size={12} />}>Contesta o toca un botón</Chip>→ arranca «{b.flujo.nombre}»</span>
                            <p className="bwz-hint">Si el botón que toca también está en el primer mensaje del flujo, sigue desde ese botón. Arranca una sola vez por persona; lo que el flujo no entiende le llega a {quien}.</p>
                        </>
                    ) : (
                        <p className="bwz-hint">Cada respuesta le llega a {quien}. Los botones de la plantilla contestan con lo que tengan configurado en Plantillas.</p>
                    )}
                </aside>
            </div>
        </div>
    );
}
