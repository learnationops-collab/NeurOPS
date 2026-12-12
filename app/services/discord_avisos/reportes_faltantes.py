"""Cada mañana, en #📋-reportes de adquisitions, quién dejó incompleto el reporte de ayer y quién tiene
llamadas sin resultado, con la persona etiquetada (reunión de estrategia del 16/11/2026, Leadership 1405).

- Desde el reporte único (ADR-W203) se avisa el día de ayer que quedó **incompleto** en `daily_closes`, para
  closers, setters y triage por igual (antes el triage se medía contra el reporte del closer y salía siempre
  como faltante). Si ayer no hubo trabajo (closer o triage sin agendas, setter un domingo) y la persona no
  lo tocó, no se avisa.
- Closers y triage: aparte, las llamadas de los últimos DIAS_ATRASO días que ya pasaron sin resultado y los
  seguimientos atrasados (fecha de seguimiento antes de hoy, como la bandeja de Seguir).
- Al final se etiqueta a la dirección comercial: cuántos reportes y seguimientos debe cada closer es lo que
  necesita para actuar (Mario, Ventas 03/12/2026).

«Ayer» es el de la zona de cada persona. Si no falta nada, no sale mensaje. Corre una vez por día desde el
scheduler (`reminder_scheduler`, en el proceso líder).
"""
import logging
import os
from datetime import datetime, timedelta

from app import db
from app.models import User
from app.models.user import ROLE_DIRECTOR_COMERCIAL
from app.services.discord_avisos import envio

logger = logging.getLogger(__name__)

CANAL = 'reportes_ventas'
HORA_UTC = int(os.environ.get('REPORTES_FALTANTES_HORA_UTC', '14'))  # 10:00 Caracas y Bolivia, 8:00 México
DIAS_ATRASO = 7
ROLES_LLAMADAS = ('closer', 'triage')
ROLES_REPORTE = ('closer', 'setter', 'triage')


def _mencion(u):
    return f'<@{u.discord_id}>' if u.discord_id else f'**{u.username}**'


def _plural(n, uno, varios):
    return f'{n} {uno if n == 1 else varios}'


def _llamadas_sin_resultado(u):
    """Las llamadas de los últimos DIAS_ATRASO días que ya pasaron sin resultado."""
    from app.services.comercial_service import ComercialService
    from app.services.user_time_service import hoy_del_usuario

    ayer = hoy_del_usuario(u) - timedelta(days=1)
    filas = ComercialService.agendas(ayer - timedelta(days=DIAS_ATRASO - 1), ayer, closer_id=u.id)
    return sum(1 for f in filas if f['post_call']['key'] == 'pendiente' and f['ya_paso'])


def _seguimientos_atrasados(u):
    """Los seguimientos con fecha anterior a hoy (zona de la persona), los mismos que «Atrasados» de Seguir."""
    from app.services.triage_seguir_service import Seguimientos, es_de_la_bandeja
    from app.services.user_time_service import hoy_del_usuario

    hoy = hoy_del_usuario(u).isoformat()
    return sum(1 for a in Seguimientos._base_query(u.id).all()
               if es_de_la_bandeja(a) and (a.fecha_seguimiento or '')[:10] and (a.fecha_seguimiento or '')[:10] < hoy)


def _ayer_incompleto(u):
    """¿El reporte de ayer quedó incompleto? Lee `daily_closes`; si el job todavía no lo cerró, lo calcula
    sin guardar. Un día sin trabajo que la persona no tocó no se avisa."""
    from app.reporte_dia.comun import cierre_de, rol_de
    from app.reporte_dia.dia import calcular, modulo
    from app.services.user_time_service import hoy_del_usuario

    ayer = hoy_del_usuario(u) - timedelta(days=1)
    close = cierre_de(u, ayer)
    rol = (close.role if close is not None else None) or rol_de(u)
    if not rol:
        return False
    m = modulo(rol)
    if close is None and m.fila(u, ayer) is not None:
        return False  # lo mandó por el flujo viejo
    if close is not None and (close.is_non_working_day or (close.data or {}).get('legado')):
        return False
    if close is not None and close.closed_at and close.status != 'incompleto':
        return False
    calc = calcular(u, ayer, rol, close)
    if not calc['faltan']:
        return False
    tocado = close is not None and (close.victory or close.tomorrow or (close.data or {}).get('mano'))
    return bool(tocado or m.hubo_trabajo(calc['vals'], ayer))


# Lo que se debe: clave de Ágora (x-chat.pendientes-card) → el texto de Discord, en singular y plural.
DEUDAS = {
    'reporte': ('el reporte de ayer quedó incompleto', 'el reporte de ayer quedó incompleto'),
    'llamada': ('llamada sin resultado', 'llamadas sin resultado'),
    'seguimiento': ('seguimiento atrasado', 'seguimientos atrasados'),
    'cancelada': ('cancelada en Google sin motivo', 'canceladas en Google sin motivo'),
}


def _texto(k, n):
    return DEUDAS[k][0] if k == 'reporte' else _plural(n, *DEUDAS[k])


def pendientes():
    """[(usuario, [(clave, cuántas)])]: solo quien debe algo, por nombre."""
    salida = []
    for u in User.query.filter(User.is_active.is_(True)).order_by(User.username).all():
        rol = u._role
        debe = []
        try:
            incompleto = rol in ROLES_REPORTE and _ayer_incompleto(u)
        except Exception as e:
            db.session.rollback()
            logger.error(f"[REPORTES FALTANTES] reporte de ayer de {u.username}: {e}")
            incompleto = False
        if incompleto:
            debe.append(('reporte', 1))
        if rol in ROLES_LLAMADAS:
            sin_resultado = _llamadas_sin_resultado(u)
            if sin_resultado:
                debe.append(('llamada', sin_resultado))
            atrasados = _seguimientos_atrasados(u)
            if atrasados:
                debe.append(('seguimiento', atrasados))
            # Las que canceló en su Google Calendar sin decir por qué (ADR-W191).
            from app.services.cancelaciones_google import pendientes as sin_motivo
            canceladas = len(sin_motivo(u.id))
            if canceladas:
                debe.append(('cancelada', canceladas))
        if debe:
            salida.append((u, debe))
    return salida


def _direccion():
    return User.query.filter(User.is_active.is_(True), User._role == ROLE_DIRECTOR_COMERCIAL).all()


def para_academia(lista):
    """El aviso para Ágora (x-chat.pendientes-card, Academia ADR-382): una fila por persona con lo que debe en claves, y
    todos etiquetados por correo (también quien no tiene Discord)."""
    from app.services.user_time_service import hoy_del_usuario

    direccion = _direccion()
    ayer = (hoy_del_usuario(direccion[0]) if direccion else datetime.utcnow().date()) - timedelta(days=1)
    personas = [{'nombre': u.username, 'correo': (u.email or '').lower(),
                 'debe': [{'k': k, 'n': n} for k, n in debe]} for u, debe in lista]
    correos = [p['correo'] for p in personas] + [(u.email or '').lower() for u in direccion]
    return {'titulo': 'Reportes pendientes', 'pie': 'Work',
            'pendientes': {'dia': ayer.isoformat(), 'personas': personas, 'cc': [u.username for u in direccion],
                           'link': (os.environ.get('FRONTEND_URL') or 'https://work.thelearnation.com').rstrip('/')},
            'menciones': list(dict.fromkeys(c for c in correos if c))}


def armar(lista):
    """El mensaje, o None si nadie debe nada."""
    if not lista:
        return None
    lineas = ['⏰ **Reportes pendientes**']
    lineas += [f"• {_mencion(u)}: {' · '.join(_texto(k, n) for k, n in debe)}" for u, debe in lista]
    direccion = _direccion()
    if direccion:
        lineas.append('cc ' + ' '.join(_mencion(u) for u in direccion))
    return '\n'.join(lineas)[:1990]


def publicar():
    """Publica el aviso. Devuelve a cuántas personas etiquetó."""
    lista = pendientes()
    texto = armar(lista)
    if texto:
        try:
            academia = para_academia(lista)
        except Exception as e:  # noqa: BLE001  (sin la tarjeta, Ágora recibe el texto)
            logger.error(f'[REPORTES FALTANTES] Sin tarjeta para Ágora: {e}')
            academia = None
        envio.enviar(CANAL, {'content': texto, 'allowed_mentions': {'parse': ['users']}}, etiqueta='REPORTES FALTANTES',
                     academia=academia)
    db.session.rollback()  # solo lectura: no deja la sesión abierta
    return len(lista)
