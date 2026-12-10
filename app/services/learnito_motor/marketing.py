"""Marketing, Programas y cada Workshop desde Learnito, sin IA (ADR-W332). Cada capacidad llama al mismo servicio que su
pantalla, así que el número es el mismo, y repite su regla de acceso:

- Marketing (`anuncios_service.tablero`): Setting, Workshop y Otras (leads, gasto, CPL, agendas, show up, ventas, New Cash,
  CAC, ROAS) y la tabla de palabras clave. Admin, operador y dirección de marketing. Sin período dicho, los últimos 30 días,
  como la pantalla. Un «segmento A» acota las fuentes como el selector de segmento.
- Programas (`programas_analitica.resumen`): AL, RR y SI con ventas, New Cash, ticket, gasto, CAC, ROAS y LTV. Admin,
  operador y las dos direcciones. Sin período dicho, este mes.
- Workshop (`WorkshopEvent.to_dict`): el embudo de un taller (el último, o el de la fecha dicha) o la lista de los últimos.
  Los totales de varios talleres los suma hoy el navegador: quedan para cuando pasen al backend.
"""
import re
import time
from datetime import date, timedelta

from app.services import verificacion_meta as vm
from app.services.copiloto_herramientas import HerramientaError
from app.services.learnito_motor import parametros as p
from app.services.learnito_motor.metricas import _contiene, _fmt, _periodo

VIGENCIA = 300
_cache = {}
FRASES_MARKETING = ['marketing', 'cpl', 'costo por lead', 'roas', 'gasto en meta', 'gasto en anuncios', 'cuanto gastamos',
                    'cuanto se gasto', 'palabras clave', 'palabra clave', 'setting vs workshop', 'workshop vs setting',
                    'fuentes', 'leads de setting', 'leads de workshop', 'cac de setting', 'cac de workshop',
                    'new cash', 'otras fuentes']
FRASES_PROGRAMAS = ['por programa', 'programas', 'cuanto vendio al', 'cuanto vendio rr', 'cuanto vendio si', 'ltv',
                    'ventas de al', 'ventas de rr', 'ventas de si', 'cac por programa', 'roas por programa']
FRASES_WORKSHOP = ['workshop', 'workshops', 'ultimo workshop', 'el taller', 'ultimo taller', 'talleres',
                   'como fue el workshop', 'como salio el workshop']
ROLES_MARKETING = ('admin', 'operator', 'director_marketing')
ROLES_PROGRAMAS = ('admin', 'operator', 'director_marketing', 'director_comercial')
ORDENES = [('agenda', 'agendas', 'agendas'), ('venta', 'ventas', 'ventas'), ('roas', 'roas', 'ROAS'),
           ('gasto', 'gasto', 'gasto'), ('cpl', 'cpl', 'CPL'), ('califica', 'pct_calificados', '% calificados')]


def _guardado(clave, calcular):
    ahora = time.monotonic()
    if clave in _cache and ahora - _cache[clave][0] < VIGENCIA:
        return _cache[clave][1]
    valor = calcular()
    _cache[clave] = (ahora, valor)
    if len(_cache) > 100:
        _cache.pop(next(iter(_cache)))
    return valor


def _x(v):
    return 'sin gasto' if v is None else f'{float(v):.2f}x'.replace('.', ',')


def _pct(v):
    return _fmt(v, 'pct')


def _plata(v):
    """Un costo: con centavos si es chico (un CPL de US$ 1,85 no es «US$ 2»)."""
    if v is None:
        return 'sin gasto'
    return f'US$ {float(v):.2f}'.replace('.', ',') if abs(float(v)) < 100 else _fmt(v, 'plata')


def _rango(t, defecto):
    """(desde, hasta, etiqueta) con las claves del header; sin período dicho, `defecto` ('30d' o 'mes')."""
    from app.services.comercial_service import ComercialService
    clave, ini, fin, etiqueta = _periodo(t)
    if clave == 'mes' and 'mes' not in t:
        clave, etiqueta = defecto, ('Últimos 30 días' if defecto == '30d' else etiqueta)
    desde, hasta = ComercialService.rango(clave, ini, fin)
    return desde, hasta, etiqueta + (f' ({desde:%d/%m}–{hasta:%d/%m})' if clave == 'custom' else '')


# --- Marketing -------------------------------------------------------------------------------------------------

def _fuente(f, detalle, segmento=False):
    if segmento:
        # Con un segmento, el gasto y los leads de Workshop no se parten: solo lo que sale de la matriz.
        leads = f"{_fmt(f['leads'], 'num')} leads · " if f.get('leads') is not None else ''
        return [f"{f.get('label')}: {leads}agendas {f.get('agendas')} (show up {_pct(f.get('pct_show_up'))}) · ventas "
                f"{f.get('ventas')} · New Cash {_fmt(f.get('new_cash'), 'plata')}"]
    lineas = [f"{f.get('label')}: {_fmt(f.get('leads'), 'num')} leads · gasto {_fmt(f.get('gasto'), 'plata')} · "
              f"CPL {_plata(f.get('cpl'))}",
              f"  Agendas {f.get('agendas')} (show up {_pct(f.get('pct_show_up'))}) · ventas {f.get('ventas')} · "
              f"New Cash {_fmt(f.get('new_cash'), 'plata')} · CAC {_plata(f.get('cac'))}",
              f"  ROAS New Cash {_x(f.get('roas_new_cash'))} · ROAS total {_x(f.get('roas_total'))}"]
    if detalle:
        lineas += [f"  Costo por agenda {_plata(f.get('costo_agenda'))} · por asistencia {_plata(f.get('costo_show'))} · "
                   f"por venta {_plata(f.get('costo_venta'))}",
                   f"  Lead → agenda {_pct(f.get('pct_lead_agenda'))} · asistió → compró {_pct(f.get('pct_show_venta'))}"
                   f" · cash total {_fmt(f.get('cash_total'), 'plata')}"]
        if f.get('cpl_meta') is not None:
            lineas.append(f"  Leads de Meta {f.get('leads_meta')} · CPL de Meta {_plata(f.get('cpl_meta'))}")
    return lineas


def _palabras(datos, t):
    filas = [f for f in datos.get('filas') or [] if f.get('clave') and not f.get('archivado')]
    nombre = p.nombre_despues(t, ['palabra clave', 'keyword'])
    if nombre and nombre not in ('mas', 'mejor', 'peor', 'que'):
        una = [f for f in filas if p.plano(f.get('nombre') or '') == nombre or f.get('clave') == nombre]
        if una:
            f = una[0]
            return [f"Palabra clave «{f['nombre']}»",
                    f"Entrantes {f['entrantes']} · calificados {_pct(f.get('pct_calificados'))} · agendas {f['agendas']}",
                    f"Ventas {f['ventas']} · New Cash {_fmt(f.get('new_cash'), 'plata')} · cobrado {_fmt(f.get('cobrado'), 'plata')}",
                    f"Gasto {_fmt(f.get('gasto'), 'plata')} · CPL {_plata(f.get('cpl'))} · costo por agenda "
                    f"{_plata(f.get('costo_agenda'))} · ROAS {_x(f.get('roas'))}", *_verificada(f)]
    clave, etiqueta = 'entrantes', 'entrantes'
    for palabra, k, nombre_orden in ORDENES:
        if palabra in t:
            clave, etiqueta = k, nombre_orden
            break
    al_reves = clave == 'cpl' or _contiene(t, 'peor') or _contiene(t, 'peores')
    filas = [f for f in filas if f.get(clave) is not None]
    filas.sort(key=lambda f: f[clave], reverse=not al_reves)
    lineas = [f"Palabras clave por {etiqueta}" + (' (de menor a mayor)' if al_reves else '')]
    for i, f in enumerate(filas[:8], 1):
        lineas.append(f"{i}. {f['nombre']}: {f['entrantes']} entrantes, {f['agendas']} agendas, {f['ventas']} ventas, "
                      f"gasto {_fmt(f.get('gasto'), 'plata')}, CPL {_plata(f.get('cpl'))}, ROAS {_x(f.get('roas'))}"
                      + _marca(f))
    return lineas


def _marca(f):
    """« (no coincide con Meta)» al lado de una palabra cuyas cifras no quedaron validadas (ADR-W489)."""
    v = (f.get('verificacion') or {}).get('veredicto')
    return f' ({vm.ROTULO[v].lower()} con Meta)' if v and not vm.validado(v) else ''


def _verificada(f):
    v = f.get('verificacion')
    if not v:
        return []
    m = v['mensajes']
    linea = f"Contra Meta: {vm.ROTULO[v['veredicto']].lower()} (conversaciones Work {m['work']}, Meta {m['meta']})"
    return [linea + ('' if vm.validado(v['veredicto']) else '. Su CPL y sus tasas se leen con cuidado.')]


def _tablero(desde, hasta, segmento):
    from app.services import anuncios_service
    datos = anuncios_service.tablero(desde, hasta, None, segmento)
    return datos if segmento else vm.anotar(datos, desde, hasta)


def marketing(user, t, original):
    if user.role not in ROLES_MARKETING:
        raise HerramientaError('Los números de Marketing los ven admin y la dirección de marketing.')
    desde, hasta, etiqueta = _rango(t, '30d')
    if (hasta - desde).days > 400:
        raise HerramientaError('El período no puede pasar de 400 días.')
    m = re.search(r'\bsegmentos? ([abcd](?:\s*(?:,|y)\s*[abcd])*)\b', t)
    segmento = ','.join(re.findall(r'[abcd]', m.group(1))).upper() if m else None
    datos = _guardado(('mk', desde, hasta, segmento), lambda: _tablero(desde, hasta, segmento))
    cab = f"Marketing · {etiqueta}" + (f" · segmento {segmento}" if segmento else '')
    if re.search(r'palabras? clave|keyword', t):
        lineas = _palabras(datos, t)
        # Una sola palabra ya dice lo suyo contra Meta; la lista lleva el aviso del período.
        aviso = None if any(x.startswith('Contra Meta') for x in lineas) else vm.aviso(datos.get('verificacion'))
        return '\n'.join([f'{cab}', *lineas, *([aviso] if aviso else []),
                          'Lo mismo que la tabla de Marketing › Palabras clave.'])
    fuentes = datos['fuentes']['fuentes']
    una = [f for f in fuentes if _contiene(t, f['key'])]
    lineas = [cab]
    for f in (una or fuentes):
        lineas += _fuente(f, bool(una), bool(segmento))
    if not una or 'otras' in t:
        o = datos['fuentes']['otras']
        lineas.append(f"Otras: {o.get('agendas')} agendas (show up {_pct(o.get('pct_show_up'))}) · ventas {o.get('ventas')}"
                      f" · New Cash {_fmt(o.get('new_cash'), 'plata')}")
        lineas.append(f"Cobrado en el período (neto): {_fmt(datos.get('cobrado_periodo'), 'plata')}")
    if segmento:
        lineas.append('Con un segmento elegido, el gasto de Meta no se parte por segmento: no hay costos ni ROAS.')
    aviso = vm.aviso(datos.get('verificacion'))
    if aviso:
        lineas.append(aviso)
    lineas.append('Los mismos números que Marketing.')
    return '\n'.join(lineas)


# --- Programas -------------------------------------------------------------------------------------------------

def programas(user, t, original):
    from app.services import programas_analitica
    if user.role not in ROLES_PROGRAMAS:
        raise HerramientaError('El análisis por programa lo ven admin y las direcciones comercial y de marketing.')
    desde, hasta, etiqueta = _rango(t, 'mes')
    datos = _guardado(('prog', desde, hasta), lambda: programas_analitica.resumen(desde, hasta))
    m = re.search(r'\b(?:de|vendio|programa) (al|rr|si)\b', t)
    pedido = p.programa(original) or (m.group(1).upper() if m else None)
    lineas = [f"Por programa · {etiqueta}"]
    for f in datos.get('filas') or []:
        if pedido and f.get('codigo') != pedido:
            continue
        ltv = (f.get('ltv') or {}).get('ltv')
        lineas.append(f"{f.get('label')}: {f.get('ventas')} ventas ({f.get('compradores')} clientes) · New Cash "
                      f"{_fmt(f.get('new_cash'), 'plata')} · cash total {_fmt(f.get('cash_total'), 'plata')} · ticket "
                      f"{_fmt(f.get('ticket'), 'plata')}")
        if f.get('codigo') != 'otros' and f.get('gasto'):
            lineas.append(f"  Gasto {_fmt(f['gasto'], 'plata')} · CAC {_plata(f.get('cac'))} · ROAS New Cash "
                          f"{_x(f.get('roas_new_cash'))} · LTV {_fmt(ltv, 'plata')}")
        elif f.get('codigo') != 'otros':
            lineas.append(f"  LTV {_fmt(ltv, 'plata')} · sin campañas de Meta etiquetadas con el programa (sin CAC ni ROAS)")
    total = datos.get('total') or {}
    if not pedido:
        lineas.append(f"Total: {total.get('ventas')} ventas · New Cash {_fmt(total.get('new_cash'), 'plata')} · "
                      f"cash total {_fmt(total.get('cash_total'), 'plata')}")
    lineas.append('Los mismos números que Programas.')
    return '\n'.join(lineas)


# --- Workshop --------------------------------------------------------------------------------------------------

def _taller(e):
    d = e.to_dict()
    return [f"Workshop «{d['name']}» · {e.date:%d/%m/%Y}",
            f"Inversión {_fmt(d['inversion'], 'plata')} · {d['leads']} leads · CPL {_plata(d['cpl'])} · CTR "
            f"{_pct(d['ctr'])}",
            f"Entraron al WhatsApp {d['whatsapp_leads']} ({_pct(d['tx_entrada_whatsapp'])}) · asistieron {d['show_up']} "
            f"({_pct(d['show_up_rate'])})",
            f"Llegaron al pitch {d['pitch_leads']} (retención {_pct(d['retencion_clase'])}) · al final "
            f"{d['pitch_final_leads']} ({_pct(d['retencion_pitch'])})",
            f"Aplicaron {d['aplicaciones_form']} ({_pct(d['pct_aplicacion'])}) · agendas {d['agendas_exitosas']} · costo "
            f"por agenda {_plata(d['costo_por_agenda'])}",
            f"Asistieron a la llamada {d['show_up_sales_call']} ({_pct(d['pct_show_up_sales_call'])}) · ventas "
            f"{d['sales']} (close rate {_pct(d['pct_close_rate'])})",
            f"Cash {_fmt(d['cash_collected'], 'plata')} · ticket {_fmt(d['ticket_promedio'], 'plata')} · ROAS "
            f"{_x(d['roas'] if d['inversion'] else None)}"]


def workshop(user, t, original):
    from app.models.workshop import WorkshopEvent
    from app.services.user_time_service import hoy_del_usuario
    if user.role not in ROLES_MARKETING:
        raise HerramientaError('Los números de Workshop los ven admin y la dirección de marketing.')
    hoy = hoy_del_usuario(user)
    pasados = WorkshopEvent.query.filter(WorkshopEvent.date <= hoy).order_by(WorkshopEvent.date.desc())
    if re.search(r'\bultimos\b|\btalleres\b|\bworkshops\b', t):
        n = min(10, max(2, p.cantidad(t, 5)))
        lineas = [f'Los últimos {n} workshops']
        for e in pasados.limit(n).all():
            d = e.to_dict()
            lineas.append(f"{e.date:%d/%m} {d['name']}: {d['leads']} leads, asistieron {d['show_up']} "
                          f"({_pct(d['show_up_rate'])}), {d['agendas_exitosas']} agendas, {d['sales']} ventas, cash "
                          f"{_fmt(d['cash_collected'], 'plata')}, ROAS {_x(d['roas'] if d['inversion'] else None)}")
        lineas.append('Los totales entre talleres los suma todavía la pantalla de Workshop.')
        return '\n'.join(lineas)
    dicha = p.fecha(user, t)
    fecha = date.fromisoformat(dicha) if dicha else (hoy if _contiene(t, 'hoy') else None)
    if fecha:
        # El taller más cercano a la fecha dicha (una semana para cada lado): «el del 25» es el del 26.
        cerca = WorkshopEvent.query.filter(WorkshopEvent.date.between(fecha - timedelta(days=7),
                                                                      fecha + timedelta(days=7))).all()
        e = min(cerca, key=lambda x: abs((x.date - fecha).days)) if cerca else None
    else:
        e = pasados.first()
    if not e:
        raise HerramientaError('No encontré un workshop en esa fecha.')
    return '\n'.join(_taller(e) + ['Los mismos números que la pantalla de Workshop.'])
