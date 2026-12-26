"""Lo que se ve al tocar una guía en Equipo (ADR-W658): si la usan, si la entendieron y si cambió algo."""
from collections import Counter, defaultdict
from statistics import median

from app.models.guia import GuiaEvento
from app.services import guias_impacto


def de_guia(guia, personas):
    """`personas`: [(usuario, celda del tablero, progreso o None)] de quienes la tienen o la abrieron. Todo es de la
    versión vigente."""
    ids = {u.id for u, _, _ in personas}
    eventos = [e for e in GuiaEvento.query.filter_by(guia_id=guia.id, version=guia.version).order_by(GuiaEvento.en)
               if e.user_id in ids]
    abiertas = defaultdict(list)
    tiempos, fallos = defaultdict(list), Counter()
    for e in eventos:
        if e.tipo == 'abierta':
            abiertas[e.user_id].append(e.en)
        elif e.tipo == 'mision' and e.mision and e.segundos is not None:
            tiempos[e.mision].append(e.segundos)
        elif e.tipo == 'evaluacion':
            fallos.update((e.detalle or {}).get('fallos') or [])
    cuenta = Counter(e.tipo for e in eventos)
    asignadas = [(u, c) for u, c, _ in personas if c['asignada']]
    aprobadas = [(c, p) for _, c, p in personas if p and p.version == guia.version and p.aprobada_at]
    return {
        'id': guia.id, 'titulo': guia.titulo, 'importancia': guia.importancia, 'practica': bool(guia.practica),
        'uso': {'asignadas': len(asignadas),
                'a_tiempo': sum(1 for u, c in asignadas if abiertas[u.id] and abiertas[u.id][0].isoformat() + 'Z' <= c['vence']),
                'abrieron': sum(1 for u in ids if abiertas[u]), 'aperturas': cuenta['abierta'],
                'seguir_despues': cuenta['seguir_despues']},
        'entendieron': {'aprobadas': len(aprobadas), 'a_la_primera': sum(1 for c, _ in aprobadas if c['estado'] == 'aprobada'),
                        'intentos': cuenta['evaluacion'], 'pistas': cuenta['pista'],
                        'fallos': [{'texto': t, 'veces': n} for t, n in fallos.most_common(5)]},
        # Sin nadie que la haya terminado, None: no es cero.
        'misiones': [{'mision': m, 'segundos': round(median(tiempos[m])) if tiempos[m] else None}
                     for m in guia.misiones()] if guia.practica else [],
        'impacto': _impacto(guia, personas),
    }


def _impacto(guia, personas):
    medida = guias_impacto.MEDIDAS.get(guia.impacto)
    if not medida:
        return None
    return {'titulo': medida['titulo'], 'meta': medida['meta'],
            'personas': [{'id': u.id, 'nombre': u.username, **guias_impacto.de_persona(
                guia.impacto, u, p.aprobada_at if p and p.version == guia.version else None)}
                for u, c, p in personas if c['asignada']]}
