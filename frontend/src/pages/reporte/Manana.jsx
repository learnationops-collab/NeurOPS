// «Mañana»: qué harías mejor, algo de la plataforma que trabó y, para el setter, cómo trabajó.
import { TextArea } from '../../components/standard';

// En el celular el foco automático abre el teclado encima del paso.
const ESCRITORIO = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: fine)').matches;

export const okManana = (m) => !!String(m?.mejor || '').trim();

export default function Manana({ manana = {}, rol, editar }) {
    const set = (patch) => editar({ manana: patch });
    return (
        <section className="rp-card ui-panel" id="rp-c-man">
            <div className="rp-dos">
                <div className="rp-campo">
                    <label htmlFor="rp-mejor">Tu objetivo para mañana</label>
                    <TextArea id="rp-mejor" name="mejor" autoFocus={ESCRITORIO} value={manana.mejor || ''} placeholder="Qué vas a lograr o hacer mejor…" onChange={(e) => set({ mejor: e.target.value })} />
                </div>
                <div className="rp-campo">
                    <label htmlFor="rp-traba">Algo de Work que te trabó</label>
                    <TextArea id="rp-traba" name="traba" value={manana.traba || ''} placeholder="Opcional. Les llega a los devs…"
                        onChange={(e) => set({ traba: e.target.value })} />
                </div>
            </div>
            {rol === 'setter' && (
                <div className="rp-campo">
                    <label htmlFor="rp-flujo">Cómo trabajaste</label>
                    <TextArea id="rp-flujo" name="flujo" value={manana.flujo || ''} placeholder="Opcional: en qué orden, qué te funcionó…"
                        onChange={(e) => set({ flujo: e.target.value })} />
                </div>
            )}
        </section>
    );
}
