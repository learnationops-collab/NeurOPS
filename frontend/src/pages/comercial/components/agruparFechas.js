/**
 * Agrupar por fecha (Mario, 08/12/2026): por día, de a tres días, por semana o por mes, con la fecha
 * local de la fila (la de la llamada en Agendas, la del cobro en Ventas). `grupo: 'fecha'` las junta
 * bajo su propio rótulo en el menú Agrupar.
 */
const dosDigitos = (n) => String(n).padStart(2, '0');
const corta = (d) => `${dosDigitos(d.getDate())}/${dosDigitos(d.getMonth() + 1)}`;
const local = (iso) => {
    if (!iso) return null;
    const d = new Date(iso.length <= 10 ? `${iso}T12:00:00` : iso);
    return Number.isNaN(d.getTime()) ? null : d;
};
const DIAS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre',
    'Octubre', 'Noviembre', 'Diciembre'];
const masDias = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
// Días desde una fecha fija, para que los tramos de tres días no cambien según el período elegido.
const indiceDe = (d) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);

const porDia = (iso) => {
    const d = local(iso);
    return d && `${DIAS[d.getDay()]} ${corta(d)}`;
};
const porTresDias = (iso) => {
    const d = local(iso);
    if (!d) return null;
    const desde = masDias(d, -(indiceDe(d) % 3));
    return `${corta(desde)} al ${corta(masDias(desde, 2))}`;
};
const porSemana = (iso) => {
    const d = local(iso);
    return d && `Semana del ${corta(masDias(d, -((d.getDay() + 6) % 7)))}`;
};
const porMes = (iso) => {
    const d = local(iso);
    return d && `${MESES[d.getMonth()]} ${d.getFullYear()}`;
};

export const agrupablesDeFecha = (fechaDe = (f) => f.fecha) => [
    { key: 'f_dia', label: 'Día', grupo: 'fecha', de: (f) => porDia(fechaDe(f)) },
    { key: 'f_tres', label: 'Cada 3 días', grupo: 'fecha', de: (f) => porTresDias(fechaDe(f)) },
    { key: 'f_semana', label: 'Semana', grupo: 'fecha', de: (f) => porSemana(fechaDe(f)) },
    { key: 'f_mes', label: 'Mes', grupo: 'fecha', de: (f) => porMes(fechaDe(f)) },
];
