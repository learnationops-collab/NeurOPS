// Datos inventados para el mockup.
window.DATOS = {
  kpis: [
    { l: 'Close rate', v: '20,2%', d: '+3,1 pts', bien: true, s: '38 ventas de 188 presentes' },
    { l: 'New Cash', v: '$28.950', d: '+18%', bien: true, s: 'neto, ventas nuevas' },
    { l: 'CAC', v: '$116', d: '−9%', bien: true, s: '$4.400 ÷ 38 compradores' },
    { l: 'Costo por resultado', v: '$0,98', d: '+6%', bien: false, s: 'Meta, conversación iniciada' },
    { l: 'LTV', v: '$1.240', d: '+4%', bien: true, s: 'cobrado por cliente a hoy' },
  ],
  embudos: {
    setting: {
      titulo: 'Setting', gasto: 3420, color: 'var(--c1)',
      pasos: [
        { l: 'Leads', n: 2180, costo: 1.57 },
        { l: 'Calificados', n: 894, costo: 3.83 },
        { l: 'Agendas', n: 212, costo: 16.1 },
        { l: 'Presentes', n: 144, costo: 23.8 },
        { l: 'Ventas', n: 29, costo: 118 },
      ],
      pie: 'ROAS New Cash 6,3x · New Cash $21.540',
    },
    workshop: {
      titulo: 'Workshop', gasto: 980, color: 'var(--c2)',
      pasos: [
        { l: 'Clics al grupo', n: 410, costo: 2.39 },
        { l: 'Entraron al grupo', n: 287, costo: 3.41, nuevo: true },
        { l: 'Agendas', n: 61, costo: 16.1 },
        { l: 'Presentes', n: 44, costo: 22.3 },
        { l: 'Ventas', n: 9, costo: 109 },
      ],
      pie: 'ROAS New Cash 7,6x · New Cash $7.410',
    },
  },
  claves: [
    { k: 'ENARM', leads: 412, calif: 52, agendas: 58, cAgenda: 13.2, ventas: 10, cVenta: 77, roas: 9.4 },
    { k: 'USMLE', leads: 188, calif: 61, agendas: 27, cAgenda: 14.8, ventas: 5, cVenta: 80, roas: 11.2 },
    { k: 'GUIA', leads: 690, calif: 34, agendas: 49, cAgenda: 15.9, ventas: 6, cVenta: 130, roas: 5.1 },
    { k: 'MIR', leads: 356, calif: 44, agendas: 38, cAgenda: 17.0, ventas: 5, cVenta: 129, roas: 4.8 },
    { k: 'REPASO', leads: 301, calif: 38, agendas: 26, cAgenda: 19.4, ventas: 2, cVenta: 252, roas: 2.2 },
    { k: 'FOCO', leads: 233, calif: 27, agendas: 14, cAgenda: 41.0, ventas: 1, cVenta: 574, roas: 0.9 },
  ],
  frioCaliente: [
    { l: 'Frío', sub: '2 talleres · leads nuevos', inv: 610, agendas: 34, show: 65, ventas: 4, roas: 6.2 },
    { l: 'Caliente', sub: '1 taller · ya siguen la cuenta', inv: 370, agendas: 27, show: 81, ventas: 5, roas: 9.9 },
  ],
  conjuntos: [
    { c: 'CG1 · Procrastinación', entraron: 96, agendas: 14, ventas: 3, cAgenda: 14 },
    { c: 'CG2 · Retención', entraron: 71, agendas: 9, ventas: 1, cAgenda: 19 },
    { c: 'CG3 · Trabajo y estudio', entraron: 58, agendas: 11, ventas: 2, cAgenda: 12 },
    { c: 'Sin conjunto', entraron: 21, agendas: 3, ventas: 0, cAgenda: null },
  ],
  // costo por resultado por día, últimos 30
  serie: {
    setting: [1.1,1.05,0.98,1.2,1.3,1.15,0.95,0.9,0.92,1.0,1.08,1.12,0.97,0.88,0.85,0.9,0.94,1.02,1.1,1.25,1.18,1.0,0.93,0.89,0.86,0.91,0.95,1.04,1.03,0.91],
    workshop: [2.6,2.4,2.5,2.2,2.1,2.3,2.7,2.9,2.4,2.2,2.0,1.9,2.1,2.3,2.5,2.4,2.2,2.0,1.95,2.1,2.3,2.6,2.4,2.2,2.1,2.0,2.2,2.35,2.3,2.39],
  },
};
