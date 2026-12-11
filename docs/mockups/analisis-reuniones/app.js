const ICONOS = {
  meet: '<svg viewBox="0 0 24 24"><path d="m22 8-6 4 6 4V8Z"/><rect x="2" y="6" width="14" height="12" rx="2"/></svg>',
  loom: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/></svg>',
  doc: '<svg viewBox="0 0 24 24"><path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9l-6-6Z"/><path d="M14 3v6h6"/></svg>',
  play: '<svg viewBox="0 0 24 24"><path d="m7 4 13 8-13 8V4Z"/></svg>',
  texto: '<svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
  chispa: '<svg viewBox="0 0 24 24"><path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/></svg>',
  check: '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>',
  repite: '<svg viewBox="0 0 24 24"><path d="M17 2l4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14M7 22l-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
  canal: '<svg viewBox="0 0 24 24"><path d="M4 9h16M4 15h16M10 3 8 21M16 3l-2 18"/></svg>',
  buscar: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  x: '<svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg>',
};

const ESTADOS = {
  pedido: { t: 'Sin aceptar', c: 'prop' },
  abierta: { t: 'Abierta', c: 'abierta' },
  hecha: { t: 'Hecha', c: 'ok' },
  vencida: { t: 'Vencida', c: 'mal' },
  rechazada: { t: 'No es mía', c: 'mal' },
  sindueno: { t: 'Sin dueño', c: 'mal' },
};
const ABIERTOS = ['pedido', 'abierta', 'vencida', 'rechazada', 'sindueno'];

function analisis() {
  return {
    pantalla: 'herramienta', // herramienta | chat
    vista: 'reuniones', // reuniones | pendientes
    yo: 'santi',
    equipo: window.EQUIPO,
    reuniones: structuredClone(window.REUNIONES),
    chat: window.CHAT,
    canal: 'Educación',
    f: { q: '', serie: '', persona: '', estado: '' },
    sel: 1,
    msg: '',
    estados: ESTADOS,
    icono: (k) => ICONOS[k],

    nombreDe(r) { return r.origen === 'loom' ? r.titulo : r.serie; },
    get series() { return [...new Set(this.reuniones.filter((r) => r.origen === 'meet').map((r) => r.serie))]; },
    // Los filtros se aplican al momento: serie (o Looms), persona, estado y texto.
    pasa(r) {
      const { q, serie, persona, estado } = this.f;
      if (serie === 'looms' && r.origen !== 'loom') return false;
      if (serie && serie !== 'looms' && r.serie !== serie) return false;
      if (persona && !r.tareas.some((t) => t.de === persona) && !(r.gente || [r.autor]).includes(persona)) return false;
      if (estado === 'revisar' && !this.porRevisar(r).length) return false;
      if (estado === 'abiertas' && !this.abiertas(r)) return false;
      if (estado === 'trabadas' && !r.tareas.some((t) => ['vencida', 'rechazada', 'sindueno'].includes(t.estado))) return false;
      if (estado === 'preguntas' && !this.sinResponder(r).length) return false;
      if (estado === 'hecho' && (this.abiertas(r) || !r.tareas.length)) return false;
      const texto = (this.nombreDe(r) + ' ' + r.resumen + ' ' + r.tareas.map((t) => t.t).join(' ')).toLowerCase();
      return !q || texto.includes(q.toLowerCase());
    },
    get visibles() { return this.reuniones.filter((r) => this.pasa(r)); },
    get hayFiltro() { return Object.values(this.f).some(Boolean); },
    limpiar() { this.f = { q: '', serie: '', persona: '', estado: '' }; },
    get r() { return this.reuniones.find((x) => x.id === this.sel && this.pasa(x)) || this.visibles[0]; },

    porRevisar(r) { return (r.propuestas || []).filter((p) => !p.creada && !p.descartada); },
    sinResponder(r) { return (r.preguntas || []).filter((q) => q.estado === 'abierta'); },
    // Learnito pregunta lo que no quedó claro; la respuesta completa la tarea.
    responder(r, q, o) {
      q.estado = 'respondida'; q.resp = { de: q.a, texto: this.equipo[o] ? this.nombre(o) : o, donde: 'Respondió en el chat' };
      if (q.tipo === 'dueno') { const t = r.tareas[q.tarea]; t.de = o; t.estado = o === this.yo ? 'abierta' : 'pedido'; }
      if (q.tipo === 'extra' && o === 'Es aparte') r.tareas.push({ ...q.nueva });
      this.toast(q.tipo === 'dueno' ? `Listo: la tarea es de ${this.nombre(o)}` : 'Respuesta guardada');
    },
    nuevaFecha(t, f) { t.cuando = f; t.estado = 'abierta'; this.toast('Fecha nueva en Leadership: ' + f); },
    // Respuesta escrita en el chat: Learnito la lee y da la pregunta por respondida.
    enviar(q) {
      if (!q.borrador) return;
      q.estado = 'respondida'; q.resp = { de: this.yo, texto: q.borrador, donde: 'Respondió en el chat' }; q.abierto = false;
      this.toast('Learnito la dio por respondida y la anotó en la reunión');
    },
    llevar(q) { q.estado = 'proxima'; q.resp = { donde: 'Va a la próxima reunión de la serie' }; this.toast('Learnito la lleva a la próxima reunión'); },
    preguntasAbiertas() {
      return this.reuniones.flatMap((r) => (r.preguntas || []).filter((q) => q.estado !== 'respondida').map((q) => ({ ...q, origen: this.nombreDe(r) + ' · ' + r.fecha, rid: r.id })));
    },
    abiertas(r) { return r.tareas.filter((t) => ABIERTOS.includes(t.estado)).length; },
    nombre(k) { return k === 'learnito' ? 'Learnito' : k === 'nadie' || !k ? 'Sin dueño' : this.equipo[k]?.n || '—'; },
    color(k) { return k === 'learnito' ? '#5b7cff' : this.equipo[k]?.c || '#888'; },
    estado(t) { return ESTADOS[t.estado]; },

    // Pendientes por persona, sacados de las mismas tareas (respetan los filtros).
    get pendientes() {
      const porPersona = {};
      this.visibles.forEach((r) => r.tareas.filter((t) => ABIERTOS.includes(t.estado) && (!this.f.persona || t.de === this.f.persona))
        .forEach((t) => (porPersona[t.de || 'nadie'] ||= []).push({ ...t, origen: this.nombreDe(r) + ' · ' + r.fecha, rid: r.id,
          veces: r.arrastra.find((a) => a.t === t.t)?.veces || 1 })));
      return Object.entries(porPersona).map(([de, items]) => ({ de, items }));
    },
    get totalPendientes() { return this.pendientes.reduce((n, p) => n + p.items.length, 0); },

    crear(p) {
      p.creada = true;
      this.r.tareas.push({ t: p.titulo, de: p.hace, estado: p.hace === this.yo ? 'abierta' : 'pedido', cuando: p.cuando, m: p.m, cita: p.cita });
      this.toast(p.hace === this.yo ? 'Tarea creada en tu Leadership' : `Pedido para ${this.nombre(p.hace)} en Leadership`);
    },
    aceptar(t) { t.estado = 'abierta'; this.toast('Aceptada: quedó en tu Leadership'); },
    noEsMia(t) { t.estado = 'rechazada'; t.motivo = `${this.nombre(t.de)}: «No es mía»`; this.toast('Learnito le avisa a quien estuvo en la reunión para reasignarla'); },
    reasignar(t, k) { t.de = k; t.estado = 'pedido'; t.motivo = null; this.toast(`Reasignada a ${this.nombre(k)}: le llega como pedido`); },
    irA(id) { this.limpiar(); this.sel = id; this.vista = 'reuniones'; this.pantalla = 'herramienta'; },

    toast(t) { this.msg = t; clearTimeout(this._t); this._t = setTimeout(() => (this.msg = ''), 2600); },
  };
}
