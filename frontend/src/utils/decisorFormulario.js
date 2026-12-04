// Quién decide, leído del formulario de agenda. La pregunta es «¿Necesitás apoyo (logístico, emocional o
// económico) de alguien…?»: «No, depende 100% de mí» es decisor; «Sí, necesito el apoyo de mis padres/pareja»,
// no. Lo usan la tarjeta de Confirmar y el árbol de Resultado (04/12/2026).

export const ES_PREGUNTA_DECISOR = /decisi|decid|acompa|qui[eé]n\s+(paga|financ|apoya)|apoyo/i;

const DECIDE_SOLO = /depende\s+100|de\s+m[ií](?![a-záéíóúñ])|m[ií]\s+mism|por\s+m[ií]\s+cuenta|\byo\b|\bsol[oa]\b|no\s+necesito/i;
const NECESITA_A_OTRO = /necesito|pareja|familia|padre|madre|espos|consult|acompa|otra persona|alguien|junto/i;

/** true decide solo, false necesita a otro, null no se entiende. Lo de decidir solo va primero. */
export function decideSolo(texto) {
    const v = String(texto ?? '').trim();
    if (!v) return null;
    if (DECIDE_SOLO.test(v)) return true;
    if (NECESITA_A_OTRO.test(v)) return false;
    // Un «no» o un «sí» pelados contestan si necesita apoyo: «no» decide solo.
    if (/^\s*no\b/i.test(v)) return true;
    if (/^\s*s[ií](?![a-záéíóúñ])/i.test(v)) return false;
    return null;
}

/** {texto, solo} de la respuesta sobre quién decide en las respuestas de la ficha ({clave, pregunta, respuesta}),
 *  o null si no la contestó. */
export function decisorDeRespuestas(respuestas) {
    const r = (respuestas || []).find((x) => ES_PREGUNTA_DECISOR.test(`${x.clave} ${x.pregunta}`));
    const texto = r ? String(r.respuesta ?? '').trim() : '';
    return texto ? { texto, solo: decideSolo(texto) } : null;
}
