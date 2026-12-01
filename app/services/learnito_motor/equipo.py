"""Lo de cada uno, desde Learnito y sin IA (ADR-W317): Mi sueldo, el reporte del día (y su semana) y las métricas
de Triage. Cada capacidad llama al mismo servicio que su pantalla y repite su regla de quién ve qué:

- Mi sueldo (`mi_sueldo_service.composicion`): cada uno el suyo; la dirección comercial, admin y operador eligen a
  cualquiera de la nómina comercial nombrándolo.
- Reporte del día (`reporte_dia.dia.armar`, `historial.armar`): el propio.
- Triage (`triage_service.metricas`): la triage ve lo suyo (`triage_alcance.solo_de`); admin, operador y dirección
  comercial, todo. Los porcentajes se calculan como la pantalla (`triageDatos.js`).
"""
import re
from datetime import timedelta

from app.services.copiloto_herramientas import HerramientaError
from app.services.learnito_motor import parametros as p
from app.services.learnito_motor.metricas import MESES, _contiene, _fmt, _periodo

FRASES_SUELDO = ['mi sueldo', 'sueldo de', 'cuanto cobro', 'cuanto voy a cobrar', 'cuanto cobra', 'mi liquidacion',
                 'liquidacion de', 'cuanto me pagan']
FRASES_REPORTE = ['mi reporte', 'reporte de hoy', 'reporte de ayer', 'reporte del dia', 'que me falta del reporte',
                  'como me fue hoy', 'como me fue ayer', 'mi dia', 'como me fue esta semana', 'mi semana',
                  'reporte de la semana', 'reporte del mes']
FRASES_TRIAGE = ['metricas de triage', 'triage', 'low ticket', 'pasaron al closer', 'pases al closer']


ESTADOS_SUELDO = {'curso': 'el mes sigue en curso', 'pendiente': 'pendiente de pago', 'pagado': 'pagado'}


def _pct(a, b):
    return f'{round(a / b * 100)} %' if b else '—'


# --- Mi sueldo -------------------------------------------------------------------------------------------------

def _mes(t, hoy):
    for i, nombre in enumerate(MESES):
        if _contiene(t, nombre):
            anio = hoy.year if i + 1 <= hoy.month else hoy.year - 1
            return f'{anio}-{i + 1:02d}', f'{nombre.capitalize()} {anio}'
    if 'mes pasado' in t:
        d = hoy.replace(day=1) - timedelta(days=1)
        return d.strftime('%Y-%m'), f'{MESES[d.month - 1].capitalize()} {d.year}'
    return hoy.strftime('%Y-%m'), f'{MESES[hoy.month - 1].capitalize()} {hoy.year} (en curso)'


def sueldo(user, t, original):
    from app.api.mi_sueldo import ROLES_CON_ACCESO, ROLES_QUE_ELIGEN
    from app.services import mi_sueldo_service as servicio
    from app.services.user_time_service import hoy_del_usuario
    if user.role not in ROLES_CON_ACCESO:
        raise HerramientaError('Mi sueldo lo ven los closers, los setters y la dirección comercial.')
    personas = servicio.personas()
    clave = servicio.clave_de_usuario(user)
    if user.role in ROLES_QUE_ELIGEN:
        nombrada = next((x for x in personas if len(p.plano(x['nombre'])) >= 3
                         and _contiene(t, p.plano(x['nombre']).split(' ')[0])), None)
        clave = nombrada['clave'] if nombrada else clave
    if not clave:
        raise HerramientaError('No figurás en la nómina comercial: pedile a Finanzas que te sume.')
    hoy = hoy_del_usuario(user)
    mes, etiqueta = _mes(t, hoy)
    datos = servicio.composicion(clave, mes, hoy)
    fila = next((h for h in datos.get('historia') or [] if h.get('mes') == mes), None)
    persona = next((x for x in personas if x['clave'] == clave), {})
    if not fila:
        raise HerramientaError(f"No hay sueldo de {persona.get('nombre', '')} en {etiqueta}.")
    comision = fila.get('comision_manual') if fila.get('comision_manual') is not None else fila.get('comision_calculada')
    estado = ESTADOS_SUELDO.get(fila.get('estado'), fila.get('estado'))
    lineas = [f"Sueldo de {persona.get('nombre')} · {etiqueta}: {_fmt(fila.get('total'), 'plata')} ({estado})",
              f"Base: {_fmt(fila.get('base'), 'plata')}",
              f"Comisión: {_fmt(comision, 'plata')}" + (' (cargada a mano)' if fila.get('comision_manual') is not None else '')]
    for c in fila.get('conceptos') or []:
        if c.get('monto'):
            lineas.append(f"  {c.get('titulo')}: {_fmt(c['monto'], 'plata')} de {c.get('pagos')} pagos")
    if fila.get('bonos'):
        lineas.append(f"Bonos: {_fmt(fila['bonos'], 'plata')}")
    if fila.get('descuentos'):
        lineas.append(f"Descuentos: {_fmt(fila['descuentos'], 'plata')}")
    lineas.append('Lo mismo que muestra Mi sueldo.')
    return '\n'.join(lineas)


# --- Reporte del día -------------------------------------------------------------------------------------------

def _kpi(k):
    v, f = k.get('v'), k.get('f')
    if v is None:
        return f"{k.get('l')}: —"
    texto = _fmt(v, 'plata') if f == 'usd' else (f'{v} %' if f in ('%', 'pct') else _fmt(v, 'num'))
    return f"{k.get('l')}: {texto}" + (f" de {k['de']}" if k.get('de') else '')


def reporte(user, t, original):
    from app.reporte_dia import dia, historial
    from app.reporte_dia.comun import rol_de
    from app.services.user_time_service import hoy_del_usuario
    rol = rol_de(user)
    if not rol:
        raise HerramientaError('El reporte del día es de closers, setters y triage.')
    periodo = 'mes' if 'mes' in t else ('7' if 'semana' in t else None)
    if periodo:
        h = historial.armar(user, rol, periodo)
        return '\n'.join([f"Tu reporte · {'este mes' if periodo == 'mes' else 'últimos 7 días'}",
                          *[_kpi(k) for k in h.get('kpis') or []], 'Lo mismo que el Historial del reporte.'])
    hoy = hoy_del_usuario(user)
    fecha = hoy - timedelta(days=1) if 'ayer' in t else hoy
    d = dia.armar(user, fecha, rol)
    estado = {'completo': 'completo ✓', 'incompleto': 'incompleto', 'en_curso': 'en curso'}.get(d.get('estado'),
                                                                                                d.get('estado'))
    lineas = [f"Tu reporte del {fecha:%d/%m}: {estado}"]
    if d.get('faltan'):
        lineas.append('Falta: ' + ', '.join(d['faltan']))
    numeros = d.get('numeros') or {}
    lineas += [_kpi(k) for k in numeros.get('kpis') or []]
    tasas = [f"{x.get('l')} {x['v']} %" for x in numeros.get('tasas') or [] if x.get('v') is not None]
    if tasas:
        lineas.append('Tasas: ' + ' · '.join(tasas))
    for a in (d.get('pendientes') or {}).get('avisos') or []:
        lineas.append(f"Aviso: {a.get('titulo')}")
    return '\n'.join(lineas)


# --- Triage ----------------------------------------------------------------------------------------------------

def triage(user, t, original):
    from app.models.user import ROLE_ADMIN, ROLE_DIRECTOR_COMERCIAL, ROLE_OPERATOR, ROLE_TRIAGE
    from app.services import triage_alcance, triage_service
    from app.services.comercial_service import ComercialService
    from app.services.user_time_service import limites_rango_utc, zona_del_usuario
    if user.role not in (ROLE_ADMIN, ROLE_OPERATOR, ROLE_DIRECTOR_COMERCIAL, ROLE_TRIAGE):
        raise HerramientaError('Las métricas de Triage las ven el triage, la dirección comercial y admin.')
    clave, ini, fin, etiqueta = _periodo(t)
    desde, hasta = ComercialService.rango(clave, ini, fin)
    inicio, final = limites_rango_utc(user, desde, hasta)
    datos = triage_service.metricas(inicio, final, zona=zona_del_usuario(user))
    if user.role == ROLE_TRIAGE:
        datos = triage_alcance.solo_de(datos, user.id)
    m = datos.get('total') or {}
    con_res = sum(m.get(k) or 0 for k in ('asistencias', 'no_show', 'canceladas', 'reagendadas', 'sin_reporte'))
    closer_res = (m.get('closer_asistieron') or 0) + (m.get('closer_no_asistieron') or 0)
    quien = 'Tus números' if user.role == ROLE_TRIAGE else 'Todo el triage'
    lineas = [f"Triage · {quien} · {etiqueta}",
              f"Agendas: {m.get('agendas', 0)}",
              f"Asistencia: {_pct(m.get('asistencias', 0), con_res)} ({m.get('asistencias', 0)} de {con_res} con resultado;"
              f" no show {m.get('no_show', 0)}, sin reporte {m.get('sin_reporte', 0)})",
              f"Calificados: {_pct(m.get('calificados', 0), m.get('asistencias', 0))} ({m.get('calificados', 0)}; "
              f"descalificados {m.get('descalificados', 0)})",
              f"Cierre low ticket: {_pct(m.get('lt_cierres', 0), m.get('lt_base', 0))} "
              f"({m.get('lt_cierres', 0)} de {m.get('lt_base', 0)}, {_fmt(m.get('lt_cobrado'), 'plata')})",
              f"Pasaron al closer: {m.get('pasaron', 0)} · asistieron {_pct(m.get('closer_asistieron', 0), closer_res)}"
              f" · cerraron {m.get('closer_cerraron', 0)} ({_fmt(m.get('closer_cobrado'), 'plata')})"]
    if user.role != ROLE_TRIAGE and re.search(r'por persona|cada una|ranking', t):
        for x in datos.get('por_persona') or []:
            cr = sum(x.get(k) or 0 for k in ('asistencias', 'no_show', 'canceladas', 'reagendadas', 'sin_reporte'))
            lineas.append(f"{x.get('nombre')}: {x.get('agendas')} agendas, asistencia {_pct(x.get('asistencias', 0), cr)}")
    lineas.append('Los mismos números que el tablero de Triage.')
    return '\n'.join(lineas)
