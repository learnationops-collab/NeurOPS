// Las cuentas de las estadísticas del protocolo, sobre los casos y sus pasos ([tipo, fecha, user_id]).
// La cohorte es la gente cuyo PRIMER contacto cae en el período: sobre ella se mide respuesta, agenda y cash.
const DIA = 864e5;
const CONTACTOS = ['contactado', 'contacto', 'seguimiento'];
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
            if (CONTACTOS.includes(tipo)) contactos += 1;
            else if (RESPUESTAS.includes(tipo) || tipo === 'acepto') { respondio = Math.max(1, contactos); break; }
        }
        const hasta = Math.min(4, respondio ?? contactos);
        filas.forEach((f) => { if (f.n <= hasta) f.llegaron += 1; });
        if (respondio) filas[Math.min(4, respondio) - 1].respondieron += 1;
    });
    return filas;
}

/** `tramo`: {desde, fin} en milisegundos (`fin` exclusivo; null = sin límite). */
export function calcular(casos, tramo, { personas = {}, motivos = {}, cierre = 'Aceptaron', conPago = true } = {}) {
    const desde = tramo?.desde ?? 0, fin = tramo?.fin ?? Infinity;
    const en = (iso) => { if (!iso) return false; const t = new Date(iso).getTime(); return t >= desde && t < fin; };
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
            const k = CONTACTOS.includes(tipo) ? 'contactos' : RESPUESTAS.includes(tipo) ? 'respuestas' : tipo === 'acepto' ? 'cierres' : null;
            if (!k) return;
            if (por) de(por)[k] += 1;
            const d = (porDia[diaLocal(t)] ||= { contactos: 0, respuestas: 0, cierres: 0 });
            d[k] += 1;
        });
        if (c.cash > 0 && c.responsable_id && en(c.t_contacto)) de(c.responsable_id).cash += c.cash;
    });
    // Los últimos días del período (hasta 30).
    const tope = Math.min(fin, Date.now()), nDias = Math.max(1, Math.min(30, desde ? Math.ceil((tope - desde) / DIA) : 30));
    const actividad = Array.from({ length: nDias }, (_, i) => {
        const iso = diaLocal(new Date(tope - (nDias - 1 - i) * DIA).toISOString());
        return { dia: iso, ...(porDia[iso] || { contactos: 0, respuestas: 0, cierres: 0 }) };
    });

    const hoy = diaLocal(new Date().toISOString());
    return {
        total: casos.length, contactados: cohorte.length, respondieron: respondieron.length, aceptaron: aceptaron.length,
        pagaron: pagaron.length, cash, vencido,
        embudo: [['En la lista', casos.length], ['Contactados', cohorte.length], ['Respondieron', respondieron.length], [cierre, aceptaron.length],
            ...(conPago ? [['Pagaron', pagaron.length]] : [])].map(([k, v]) => ({ k, v })),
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

/** Lo que entró por el link de Cash Protocol en el período: personas que agendaron, asistieron y pagaron, y su cash neto. */
export function delLink(agendas, tramo) {
    const desde = tramo?.desde ?? 0, fin = tramo?.fin ?? Infinity, gente = new Map();
    (agendas || []).forEach((a) => {
        const t = a.t ? new Date(a.t).getTime() : 0;
        if (t < desde || t >= fin) return;
        const g = gente.get(a.client_id) || { asistio: false, cash: 0 };
        gente.set(a.client_id, { asistio: g.asistio || a.asistio, cash: g.cash + (a.cash || 0) });
    });
    const l = [...gente.values()], pagaron = l.filter((g) => g.cash > 0).length, cash = l.reduce((n, g) => n + g.cash, 0);
    return { agendaron: l.length, asistieron: l.filter((g) => g.asistio).length, pagaron, cash, ticket: pagaron ? cash / pagaron : null };
}
