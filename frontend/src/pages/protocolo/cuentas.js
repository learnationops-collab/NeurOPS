// Las cuentas de las estadísticas del protocolo, sobre los casos y sus pasos ([tipo, fecha, user_id]).
// La cohorte es la gente cuyo PRIMER contacto cae en el período: sobre ella se mide respuesta, agenda y cash.
const DIA = 864e5;
const RESPUESTAS = ['respondio', 'rechazo'];
// «cierres»: los que llegaron al final del protocolo (entraron al grupo en Cash, aceptaron pagar en Installments).
const mediana = (l) => { if (!l.length) return null; const o = [...l].sort((a, b) => a - b), m = o.length >> 1; return o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
const diaLocal = (iso) => { const d = new Date(iso); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

/** En qué intento respondió (1, 2, 3, 4+) y hasta qué intento llegó cada caso. */
function intentos(cohorte) {
    const filas = [1, 2, 3, 4].map((n) => ({ n, k: n === 4 ? '4.º o más' : `${n}.º`, llegaron: 0, respondieron: 0 }));
    cohorte.forEach((c) => {
        let contactos = 0, respondio = null;
        for (const [tipo] of c.eventos) {
            if (tipo === 'reabrio') break;
            if (tipo === 'contacto') contactos += 1;
            else if (RESPUESTAS.includes(tipo)) { respondio = Math.max(1, contactos); break; }
        }
        const hasta = Math.min(4, respondio ?? contactos);
        filas.forEach((f) => { if (f.n <= hasta) f.llegaron += 1; });
        if (respondio) filas[Math.min(4, respondio) - 1].respondieron += 1;
    });
    return filas;
}

export function calcular(casos, dias, { personas = {}, motivos = {}, cierre = 'Aceptaron' } = {}) {
    const desde = dias ? Date.now() - dias * DIA : 0;
    const en = (iso) => !!iso && new Date(iso).getTime() >= desde;
    const cohorte = casos.filter((c) => en(c.t_contacto));
    const con = (k) => cohorte.filter((c) => c[k]);
    const respondieron = con('t_respuesta'), aceptaron = con('t_acepto'), pagaron = cohorte.filter((c) => c.cash > 0);
    const cash = cohorte.reduce((s, c) => s + (c.cash || 0), 0);
    const vencido = casos.reduce((s, c) => s + (c.vencido || 0), 0);

    const porMotivo = {};
    casos.forEach((c) => { if (c.etapa === 'apagado' && en(c.t_apagado)) porMotivo[c.motivo || 'otro'] = (porMotivo[c.motivo || 'otro'] || 0) + 1; });

    // Por persona: lo que marcó cada uno en el período, y el cash de los casos que lleva.
    const gente = {};
    const de = (id) => (gente[id] ||= { id, nombre: personas[id] || 'Sin nombre', contactos: 0, respuestas: 0, cierres: 0, cash: 0 });
    const porDia = {};
    casos.forEach((c) => {
        c.eventos.forEach(([tipo, t, por]) => {
            if (!en(t)) return;
            const k = tipo === 'contacto' ? 'contactos' : RESPUESTAS.includes(tipo) ? 'respuestas' : tipo === 'acepto' ? 'cierres' : null;
            if (!k) return;
            if (por) de(por)[k] += 1;
            const d = (porDia[diaLocal(t)] ||= { contactos: 0, respuestas: 0, cierres: 0 });
            d[k] += 1;
        });
        if (c.cash > 0 && c.responsable_id && en(c.t_contacto)) de(c.responsable_id).cash += c.cash;
    });
    const nDias = Math.min(dias || 30, 30);
    const actividad = Array.from({ length: nDias }, (_, i) => {
        const iso = diaLocal(new Date(Date.now() - (nDias - 1 - i) * DIA).toISOString());
        return { dia: iso, ...(porDia[iso] || { contactos: 0, respuestas: 0, cierres: 0 }) };
    });

    const hoy = diaLocal(new Date().toISOString());
    return {
        total: casos.length, contactados: cohorte.length, respondieron: respondieron.length, aceptaron: aceptaron.length,
        pagaron: pagaron.length, cash, vencido,
        embudo: [['En la lista', casos.length], ['Contactados', cohorte.length], ['Respondieron', respondieron.length], [cierre, aceptaron.length],
            ['Pagaron', pagaron.length]].map(([k, v]) => ({ k, v })),
        intentos: intentos(cohorte),
        motivos: Object.entries(porMotivo).map(([k, v]) => ({ k: motivos[k] || k, v })).sort((a, b) => b.v - a.v),
        gente: Object.values(gente).sort((a, b) => b.contactos - a.contactos || b.cash - a.cash),
        actividad,
        paraHoy: casos.filter((c) => c.toca).length,
        atrasados: casos.filter((c) => c.toca && c.proxima && c.proxima < hoy).length,
        sinContactar: casos.filter((c) => c.etapa === 'bandeja').length,
        diasARespuesta: mediana(respondieron.map((c) => (new Date(c.t_respuesta) - new Date(c.t_contacto)) / DIA)),
        ticket: pagaron.length ? cash / pagaron.length : null,
    };
}
