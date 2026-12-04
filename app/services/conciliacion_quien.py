"""Diferencias › Accionar (04/12/2026, Mario): de quién es cada venta reportada, para verlo de un
vistazo en la ventana: el closer, el setter (si hubo) y de dónde vino (setting, workshop, VSL…).

Es la misma cuenta de la nómina y de Procedencia: el closer sale del correo del vendedor
(`resolver_nombre_closer`), el setter de la agenda que originó la venta (`setter_de_la_venta`) y el
origen de `procedencia_por_venta`, con la atribución corrida sobre las ventas del período más las de
la conciliación, una sola vez.
"""
from app.models import FinancialSale

BALDES = {'workshop': 'Workshop', 'setting': 'Setting', 'vsl': 'VSL', 'fulfillment': 'Fulfillment',
          'sin_procedencia': 'Sin procedencia'}


def quien_de_ventas(ids, desde, hasta):
    """{id de venta -> {closer, setter, origen}} de las ventas `ids`."""
    from app.services.attribution_service import AttributionService
    from app.services.closer_name_service import resolver_nombre_closer
    from app.services.comercial_service import ComercialService
    from app.services.nomina_service import setter_de_la_venta
    from app.services.procedencia_ingresos_service import agendas_para_atribuir, procedencia_por_venta

    if not ids:
        return {}
    ventas = FinancialSale.query.filter(FinancialSale.id.in_(list(ids))).all()
    contexto = list({v.id: v for v in [*ComercialService.ventas_del_periodo(desde, hasta), *ventas]}.values())
    agendas = agendas_para_atribuir()
    atribucion = AttributionService.get_sales_attribution(sales=contexto, agendas=agendas)
    origenes = procedencia_por_venta(ventas, contexto=contexto, agendas=agendas)
    datos = {}
    for v in ventas:
        balde, _, detalle = origenes.get(v.id, ('sin_procedencia', None, None))
        setter = setter_de_la_venta(v, atribucion.get(v.id))
        datos[v.id] = {
            'closer': resolver_nombre_closer(v.email_vendedor) or None,
            'setter': None if setter == 'Sin Setter' else setter,
            'origen': BALDES.get(balde, balde),
            'origen_detalle': detalle if balde != 'setting' else None,
            'is_excluded_from_payroll': bool(v.is_excluded_from_payroll),
        }
    return datos
