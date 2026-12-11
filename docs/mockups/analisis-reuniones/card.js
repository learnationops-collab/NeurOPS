// La tarjeta de Learnito: usa ICONOS y ESTADOS de app.js y los datos de datos.js.
function tarjeta() {
  return {
    yo: 'mario',
    variante: 1, // 1 = reunión (Educational Team), 2 = Loom
    equipo: window.EQUIPO,
    reuniones: structuredClone(window.REUNIONES),
    largo: false,
    desplegadas: {},
    abiertaPor: false,
    msg: '',
    icono: (k) => ICONOS[k],

    get r() { return this.reuniones.find((x) => x.id === this.variante); },
    nombre(k) { return k ? this.equipo[k]?.n || '—' : 'Sin dueño'; },
    color(k) { return k ? this.equipo[k]?.c || '#888' : '#888'; },

    // Todo lo de cada persona junto: sus tareas, lo que se le pregunta y sus avisos. Lo tuyo primero.
    get personas() {
      const r = this.r, ks = new Set();
      r.tareas.forEach((t) => t.de && ks.add(t.de));
      (r.preguntas || []).forEach((q) => ks.add(q.a));
      (r.avisos || []).filter((a) => !a.luego).forEach((a) => ks.add(a.a));
      return [...ks].map((k) => ({
        k,
        tareas: r.tareas.filter((t) => t.de === k),
        preguntas: (r.preguntas || []).filter((q) => q.a === k),
        avisos: (r.avisos || []).filter((a) => a.a === k && !a.luego),
      })).map((p) => ({ ...p, pendiente: p.tareas.filter((t) => t.estado !== 'hecha').length + p.preguntas.filter((q) => q.estado === 'abierta').length }))
        .sort((a, b) => (b.k === this.yo) - (a.k === this.yo) || b.pendiente - a.pendiente);
    },
    abierto(p) { return this.desplegadas[p.k] ?? p.k === this.yo; },
    alternar(p) { this.desplegadas[p.k] = !this.abierto(p); },
    resumenDe(p) {
      const n = (x, s, pl) => (x ? x + ' ' + (x === 1 ? s : pl) : null);
      return [n(p.tareas.length, 'tarea', 'tareas'), n(p.preguntas.length, 'pregunta', 'preguntas'), n(p.avisos.length, 'aviso', 'avisos')].filter(Boolean).join(' · ');
    },
    tituloTarea(q) { return this.r.tareas[q.tarea]?.t; },

    get total() { return this.r.tareas.length; },
    get hechas() { return this.r.tareas.filter((t) => t.estado === 'hecha').length; },
    get enCurso() { return this.r.tareas.filter((t) => t.estado === 'abierta').length; },
    get abiertasQ() { return (this.r.preguntas || []).filter((q) => q.estado === 'abierta').length; },
    get cerrada() { return this.hechas === this.total && !this.abiertasQ; },

    aceptar(t) { t.estado = 'abierta'; this.toast('Aceptada: está en tu Leadership'); },
    noEsMia(t) { t.estado = 'rechazada'; this.toast('Learnito le pregunta a quien estuvo en la reunión de quién es'); },
    hecha(t) { t.estado = 'hecha'; },
    elegir(q, o) {
      q.estado = 'respondida'; q.resp = { de: this.yo, texto: this.equipo[o] ? this.nombre(o) : o };
      if (q.tipo === 'dueno') { const t = this.r.tareas[q.tarea]; t.de = o; t.estado = o === this.yo ? 'abierta' : 'pedido'; }
      if (q.tipo === 'extra' && o === 'Es aparte') this.r.tareas.push({ ...q.nueva });
    },
    enviar(q) {
      if (!q.borrador) return;
      q.estado = 'respondida'; q.resp = { de: this.yo, texto: q.borrador }; q.escribiendo = false;
      this.toast('Learnito la dio por respondida');
    },
    llevar(q) { q.estado = 'proxima'; q.resp = { donde: 'Va a la próxima reunión de la serie' }; },
    cerrarTodo() {
      this.r.tareas.forEach((t) => { if (!t.de) t.de = 'belu'; t.estado = 'hecha'; });
      (this.r.preguntas || []).forEach((q) => { if (q.estado === 'abierta') { q.estado = 'respondida'; q.resp = { de: q.a, texto: 'Resuelto' }; } });
    },
    reiniciar() { this.reuniones = structuredClone(window.REUNIONES); this.abiertaPor = false; this.desplegadas = {}; },
    toast(t) { this.msg = t; clearTimeout(this._t); this._t = setTimeout(() => (this.msg = ''), 2400); },
  };
}
