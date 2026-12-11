"""El «Reporte del día» del closer y del setter como tarjeta propia de Ágora (ADR-W515, Academia ADR-343).

Hasta acá el reporte del día llegaba al chat como el texto de Discord (nombre y fecha): lo que importaba estaba
en la imagen, que Ágora no muestra. Ahora `post_reporte(..., academia=...)` manda también los números, y la
Academia los dibuja con `x-chat.diario-card`: el cash y sus partes, el embudo con sus caídas, los anillos y la
reflexión del closer; los números del día, los embudos por canal, los follow-ups y la reflexión del setter.

Una sola forma para los dos (`diario`): `kpis`, `embudos` (cada uno con sus etapas y el % entre etapas),
`anillos`, `datos`, `barras`, `reflexion` y `avisos`. Lo que un reporte no tiene no se manda. Los textos ya van
escritos (porcentajes con coma, montos con su signo): la Academia solo dibuja.
"""
from app.services.setter_reporte_discord import COLOR, NOMBRE, fmt_pct, pct

ROSA, VIOLETA, CELESTE, VERDE, AMBAR = '#ff3fa4', '#8b7bff', '#1e9fc9', '#2fbf8f', '#f5b041'


def _etapas(pares, notas=None):
    """[(rótulo, valor)] → etapas con el % de cada una sobre la anterior (None si la anterior es 0)."""
    notas = notas or {}
    salida = []
    for i, (rotulo, valor) in enumerate(pares):
        antes = pares[i - 1][1] if i else None
        salida.append({'l': rotulo, 'v': valor, 'nota': notas.get(rotulo, ''),
                       'pct': (round(valor / antes * 100) if antes else None) if i else None})
    return salida


def _texto(valor, largo=1300):
    """La reflexión en una línea y con tope; '' si no dice nada («-», «.»)."""
    texto = ' '.join(str(valor or '').split())
    if not texto.strip('-.·_ '):
        return ''
    return texto if len(texto) <= largo else texto[:largo - 1].rstrip() + '…'


def closer(datos):
    """Desde `closer._prepare_report_data(report)`: lo mismo que dibuja la imagen de Discord."""
    fc = datos.get('funnel_chart') or {}
    puentes = fc.get('puentes') or []
    etapas = []
    for i, e in enumerate(fc.get('etapas') or []):
        p = puentes[i - 1] if i and i - 1 < len(puentes) else {}
        etapas.append({'l': e.get('l'), 'v': e.get('v') or 0, 'nota': e.get('nota') or '',
                       'pct': p.get('pct') if i else None, 'caida': ' · '.join(p.get('caidas') or []) if i else ''})
    r, g, ag = datos['rates'], datos['general'], datos['agendas']['totals']
    tot = datos['sales']['totals']
    fu = datos['follow_up']
    ventas, senas = datos['funnel']['sales'], datos['funnel']['deposits']
    concluidas = ag['attended'] + ag['no_show']
    reflexion = [{'l': rotulo, 't': _texto(t)} for rotulo, t in (('Victoria', datos['reflections']['victory']),
                                                                  ('Mañana', datos['reflections']['opportunity']))
                 if _texto(t) and t != 'Sin especificar']
    return {
        'tipo': 'closer',
        'persona': datos['closer_name'],
        'fecha': datos['date_str'],
        'dia': datos.get('report_day_label') or '',
        'tarde': f"enviado tarde, el {datos['sent_date_str']}" if datos.get('late') else '',
        'cash': {
            'v': f"${tot['cash']}",
            'sub': f"{ventas} {'venta' if ventas == 1 else 'ventas'} · {senas} {'seña' if senas == 1 else 'señas'}",
            'partes': [{'l': p['label'], 'v': f"${p['cash']}", 'c': p['color'], 'pct': p['pct']}
                       for p in datos.get('cash_parts') or []],
        },
        'embudos': [{'titulo': 'Embudo del día', 'c': VIOLETA, 'etapas': etapas}] if etapas else [],
        'anillos': [
            {'l': 'Show up', 'pct': r['show_rate'], 'sub': f"{ag['attended']} de {concluidas}", 'c': VERDE},
            {'l': 'Oferta', 'pct': r['pitch_rate'], 'sub': f"{g['offers_made']} de {ag['attended']}", 'c': VIOLETA},
            {'l': 'Close rate', 'pct': r['close_rate_operativo'], 'sub': f"{r['close_rate_promesa']}% con señas", 'c': ROSA},
        ],
        'datos': [
            {'l': 'Slots', 'v': str(g['slots']), 'sub': f"{g['slots_available_pct']}% libres", 'icono': 'calendar-days', 'c': CELESTE},
            {'l': 'Seguimientos', 'v': str(fu['total_sent']),
             'sub': (f"{fu['total_replied']} respondieron · {fu['closed']} {'cerró' if fu['closed'] == 1 else 'cerraron'}"
                     if fu['total_sent'] else 'ninguno hoy'),
             'icono': 'arrow-path', 'c': AMBAR},
        ],
        'reflexion': reflexion,
    }


def setter(stat, linea_agendas=None, promedio=None):
    """Desde la fila del reporte (`SetterDailyStats`), v1 o v2: `setter_reporte_v2.leer` entiende las dos."""
    from app.services import setter_reporte_v2

    lectura = setter_reporte_v2.leer(stat)
    tot, canales, b = lectura['totales'], lectura['canales'], lectura['bienvenidas']
    e, fu, resp = lectura['embudo'], lectura['followups'], lectura['followups_respondidos']
    reflexiones = stat.reflections if isinstance(stat.reflections, dict) else {}
    flujo = lectura['reflexion'].get('flujo_trabajo') or reflexiones.get('daily_reflection') or ''
    win = lectura['reflexion'].get('win_del_dia') or reflexiones.get('win_of_day') or ''
    base = {
        'tipo': 'setter',
        'persona': stat.setter.username if getattr(stat, 'setter', None) else 'Setter',
        'fecha': stat.date.strftime('%d/%m/%Y'),
    }
    if lectura['no_laborable']:
        return {**base, 'no_laborable': True}

    def reparto(clave):
        if not canales:
            return None
        suma = canales['anuncios'][clave] + canales['inbound'][clave]
        return round(canales['anuncios'][clave] / suma * 100) if suma else None

    prom = promedio or {}
    kpis = [
        {'l': 'Entrantes', 'v': str(tot['entrantes']), 'sub': f"prom. {prom['entrantes']}" if prom else '', 'reparto': reparto('entrantes')},
        {'l': 'Cualificación', 'v': fmt_pct(pct(tot['cualificados'], tot['entrantes'])),
         'sub': f"prom. {prom['cualificacion']}" if prom else ''},
        {'l': 'Apertura', 'v': fmt_pct(pct(tot['aperturas'], tot['entrantes'])), 'sub': ''},
        {'l': 'Agendas', 'v': str(tot['agendas']), 'sub': f"prom. {prom['agendas']}" if prom else '', 'reparto': reparto('agendas')},
    ]
    if b and b['hechas']:
        kpis.append({'l': 'Bienvenidas', 'v': fmt_pct(pct(b['respondidas'], b['hechas'])), 'sub': f"{b['respondidas']} de {b['hechas']}"})

    embudos = []
    if canales:
        for canal, nombre in NOMBRE.items():
            d = canales[canal]
            embudos.append({'titulo': nombre, 'c': COLOR[canal], 'pie': f"{fmt_pct(pct(d['aperturas'], d['entrantes']))} apertura",
                            'etapas': _etapas([('Entrantes', d['entrantes']), ('Cualificados', d['cualificados']),
                                               ('Agendas', d['agendas'])])})
        if b['hechas']:
            embudos.append({'titulo': 'Bienvenidas', 'c': COLOR['bienvenidas'],
                            'pie': f"{fmt_pct(pct(b['aperturas'], b['respondidas']))} apertura",
                            'etapas': _etapas([('Hechas', b['hechas']), ('Respondidas', b['respondidas']),
                                               ('Aperturas', b['aperturas'])])})
    split = f"{canales['anuncios']['agendas']} anuncios · {canales['inbound']['agendas']} inbound" if canales else ''
    embudos.append({'titulo': 'Embudo · ambos canales' if canales else 'Embudo', 'c': VIOLETA, 'principal': True,
                    'pie': f"{fmt_pct(pct(e['agendas'], e['cualificados']))} de cualificados a agenda",
                    'etapas': _etapas([('Cualificados', e['cualificados']), ('Dolor', e['dolor']), ('Oferta', e['oferta']),
                                       ('Link', e['link']), ('Agendas', e['agendas'])], {'Agendas': split})})

    nombres_fu = (('entrantes', 'Entrantes'), ('dolor', 'Dolor'), ('oferta', 'Oferta'), ('link', 'Link'))
    barras = [{'l': n, 'env': fu.get(k, 0), 'resp': min(resp.get(k, 0), fu.get(k, 0))} for k, n in nombres_fu]
    total, respondidos = sum(fu.values()), sum(resp.values())
    return {
        **base,
        'kpis': kpis,
        'embudos': embudos,
        'barras': {'titulo': 'Follow-ups', 'filas': barras, 'v': str(total),
                   'sub': f"{respondidos} respondieron · {fmt_pct(pct(respondidos, total))}"} if total else None,
        'agendas': linea_agendas.replace('📊 ', '') if linea_agendas else '',
        'reflexion': [{'l': rotulo, 't': _texto(t)} for rotulo, t in (('Flujo de trabajo', flujo), ('Win del día', win)) if _texto(t)],
        'avisos': [a['msg'] for a in setter_reporte_v2.avisos(lectura)][:6],
    }


def para_academia(diario):
    """El aviso entero para `academia.publicar`: el título de siempre y el reporte en `diario`."""
    quien = 'closer' if diario['tipo'] == 'closer' else 'setter'
    return {'titulo': 'Reporte del día', 'nombre': diario['persona'], 'estado': quien,
            'pie': 'Work', 'diario': {k: v for k, v in diario.items() if v not in (None, '', [])}}


def closer_para_academia(datos):
    """Nunca lanza: sin la tarjeta propia, Ágora arma la del texto."""
    try:
        return para_academia(closer(datos))
    except Exception:  # noqa: BLE001
        from flask import current_app
        current_app.logger.exception('[REPORTE] Sin tarjeta del día del closer para Ágora')
        return None


def setter_para_academia(stat, linea_agendas=None):
    try:
        from app.services.setter_reporte_discord import _promedios_previos
        try:
            promedio = _promedios_previos(stat)
        except Exception:  # noqa: BLE001
            promedio = None
        return para_academia(setter(stat, linea_agendas, promedio))
    except Exception:  # noqa: BLE001
        from flask import current_app
        current_app.logger.exception('[REPORTE] Sin tarjeta del día del setter para Ágora')
        return None
