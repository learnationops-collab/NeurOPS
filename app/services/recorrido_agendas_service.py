"""El recorrido de las agendas de Setting y de Workshop entre el triage y el closing (ADR-W719, Mario 31/12/2026).

Una agenda puede ir directo a un closer, pasar antes por el triage o quedarse ahí. Las tarjetas de Anuncios mezclaban las dos
llamadas: quien solo habló con el triage contaba como presente en la venta y bajaba el close rate. Acá se separan, con la regla de
Closing (`triage_service.es_de_triage`: es de triage la llamada que atiende alguien con ese rol). Cada persona con una llamada del
período que ya pasó está en UNO de tres grupos:

  · directo: habló con un closer sin pasar por el triage;
  · por_triage: el triage la pasó a un closer (el pase, `triage_pases`, aunque esa llamada todavía no haya sido) o tuvo las dos;
  · solo_triage: tuvo la de triage y no pasó.

`sin_llamada`: agendaron en el período y su llamada todavía no fue (o se cayó): lo que separa las agendas creadas de las llamadas.
El paso a closing es de los que SE PRESENTARON al triage: a quien no fue no se lo podía pasar.
"""
from collections import defaultdict

from app.services import conteo_agendas_service, triage_pases
from app.services.triage_service import es_de_triage

FUENTES = {'setting': ('setting',), 'workshop': ('workshop',), 'todos': ('setting', 'workshop')}
GRUPOS = {'directo': 'fueron directo a un closer', 'por_triage': 'llegaron al closer por el triage',
          'solo_triage': 'hablaron solo con el triage', 'sin_llamada': 'todavía sin su llamada',
          'closing': 'con llamada de closing que ya pasó', 'triage': 'con llamada de triage que ya pasó',
          'pasaron': 'se presentaron al triage y pasaron a un closer'}


def partir(citas):
    """(las de closing, las de triage)."""
    closing, triage = [], []
    for a in citas:
        (triage if es_de_triage(a) else closing).append(a)
    return closing, triage


def _quien(a):
    from app.services.setting_cierre_service import _persona
    return _persona({'person_uuid': a.person_uuid, 'client_id': a.client_id, 'id': a.id})


def grupos(citas, desde, hasta, fuentes):
    """{grupo: [persona]} de `GRUPOS`, más `presentes_triage`."""
    from app.services.setting_cierre_service import _por_persona
    closing, triage = partir(citas)
    en_closing, en_triage = _por_persona(closing), _por_persona(triage)
    pases, enlace = triage_pases.pases_de(triage), triage_pases._pase_de(closing)
    paso = {_quien(a) for a in triage if a.id in pases} | {_quien(a) for a in closing if enlace.get(a.id)}
    paso |= set(en_triage) & set(en_closing)
    salida = {k: [] for k in GRUPOS}
    salida['closing'] = [q for q, p in en_closing.items() if p['base']]
    salida['triage'] = [q for q, p in en_triage.items() if p['base']]
    salida['presentes_triage'] = [q for q, p in en_triage.items() if p['asistio']]
    salida['pasaron'] = [q for q in salida['presentes_triage'] if q in paso]
    con_llamada = dict.fromkeys(salida['closing'] + salida['triage'])
    for q in con_llamada:
        salida['por_triage' if q in paso else 'directo' if q in en_closing else 'solo_triage'].append(q)
    salida['sin_llamada'] = [q for q in _agendaron(desde, hasta, fuentes) if q not in con_llamada]
    return salida


def _agendaron(desde, hasta, fuentes):
    """{persona: id en el libro de agendas} de quienes agendaron en el período."""
    return {('p', p['person_uuid']) if p['person_uuid'] else ('libro', p['agenda_id']): p['agenda_id']
            for p in conteo_agendas_service.personas(desde, hasta, 'alta') if p['fuente'] in fuentes}


def resumen(citas, desde, hasta, fuentes):
    """Las cuentas del recorrido, planas, para sumarlas al total de las tarjetas."""
    g = grupos(citas, desde, hasta, fuentes)
    return {'triage_base': len(g['triage']), 'triage_asistieron': len(g['presentes_triage']), 'triage_pasaron': len(g['pasaron']),
            'directo': len(g['directo']), 'por_triage': len(g['por_triage']), 'solo_triage': len(g['solo_triage']),
            'sin_llamada': len(g['sin_llamada'])}


def lista(fuente, que, desde, hasta):
    """`{columnas, filas, resumen}` de un grupo, una fila por persona: la llamada a la que fue o, si no fue a ninguna, la última."""
    from app.services import fuentes_registros_service
    from app.services.setting_cierre_service import _llamadas_de
    if fuente not in FUENTES or que not in GRUPOS:
        raise ValueError('Esa cifra todavía no tiene lista.')
    fuentes = FUENTES[fuente]
    citas = _llamadas_de(desde, hasta, fuentes)
    elegidas = grupos(citas, desde, hasta, fuentes)[que]
    base = 'alta' if que == 'sin_llamada' else 'reunion'
    todo = [fuentes_registros_service.registros(f, 'agendas', desde, hasta, base) for f in fuentes]
    por_id = {f['id']: f for t in todo for f in t['filas']}
    ids = defaultdict(list)
    if que == 'sin_llamada':
        for q, i in _agendaron(desde, hasta, fuentes).items():
            ids[q].append(str(i))
    else:
        closing, triage = partir(citas)
        for a in triage if que in ('triage', 'solo_triage', 'pasaron') else closing if que == 'closing' else closing + triage:
            ids[_quien(a)].append(str(a.id))
    filas = []
    for q in elegidas:
        suyas = [por_id[i] for i in ids[q] if i in por_id]
        if suyas:
            filas.append(max(suyas, key=lambda f: (f['asistio'] == 'Sí', f['cita'])))
    filas.sort(key=lambda f: f['cita'], reverse=True)
    return {'columnas': todo[0]['columnas'], 'filas': filas, 'resumen': f'{len(filas)} personas {GRUPOS[que]}'}
