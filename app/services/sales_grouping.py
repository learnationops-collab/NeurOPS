"""A qué venta (`Sale`) va cada pago (`FinancialSale`) (20/10/2026). Las reglas:
  · renovación y upsell abren siempre una venta nueva (decisión de Santiago, 20/10);
  · cada venta tiene un único primer pago (20/10/2026): completo, parcial o seña se suman a la venta
    abierta del cliente en ese programa. Si la abierta ya tenía su pago completo, se suman igual pero
    la venta queda para revisar (un primer pago cargado de más). Si el resto llega a más de 4 meses
    también queda para revisar;
  · la cuota se suma a la venta abierta. Si es la primera cuota después de una seña sola, cuenta
    solo a menos de un mes (`senas_conversion`, `ticket_service.es_primera_cuota`): más tarde se
    suma igual, pero la venta queda para revisar.
Lo que no encaja se suma igual y la venta lleva `review_note` con el motivo: ningún pago se
queda sin venta por una duda.

Pagos viejos sin programa en el tipo de pago (formato viejo de la hoja, 2025): el programa sale del
nombre del producto en el texto («Ace Learner»).

Funciones puras, sin base: `sale_service` lee y escribe.
"""
from collections import Counter
from dataclasses import dataclass, field

from app.services.closer_service import PROGRAM_LABELS, _program_from_examen
from app.services.pagos_copia import copia
from app.services.sheets_service import SheetsService
from app.services.ticket_service import _dia, _misma_venta, claves_de_cliente, es_primera_cuota

KIND_DE_TIPO = {'renovacion': 'renewal', 'upsell': 'upsell'}
CODIGO_DE_LABEL = {label: codigo for codigo, label in PROGRAM_LABELS.items()}

NOTA_CUOTA_SIN_VENTA = 'cuota sin una venta anterior registrada'
NOTA_CUOTA_TARDE = 'cuota a más de un mes de la seña'
NOTA_CUOTA_DE_COMPLETO = 'cuota después de un pago completo'
NOTA_SIN_TIPO = 'tipo de pago no reconocido'
NOTA_RESTO_TARDE = 'el resto llegó a más de 4 meses de la venta'
NOTA_OTRO_PRIMER_PAGO = 'otro primer pago después del completo'
DIAS_RESTO_TARDE = 120
PALABRAS_DE_PROGRAMA = {'elite': 'EL', 'learner': 'AL', 'roadmap': 'RR', 'iniciative': 'SI', 'initiative': 'SI', 'specialist': 'SI'}


@dataclass
class Pago:
    id: int
    claves: tuple
    programa: str | None
    tipo: str | None
    dia: object
    client_id: int | None = None
    vendedor: str | None = None
    setter: str | None = None
    monto: float | None = None


@dataclass
class Venta:
    programa: str | None
    kind: str
    pagos: list = field(default_factory=list)
    notas: list = field(default_factory=list)

    @property
    def tipos(self):
        return [p.tipo for p in self.pagos]

    @property
    def solo_sena(self):
        return bool(self.pagos) and all(t == 'seña' for t in self.tipos)

    @property
    def ultimo_de_venta(self):
        """El día del último completo o parcial: hasta ahí llega «a pocos días» del resto."""
        return next((p.dia for p in reversed(self.pagos) if p.tipo in ('completo', 'parcial')), None)

    @property
    def client_id(self):
        ids = Counter(p.client_id for p in self.pagos if p.client_id)
        return ids.most_common(1)[0][0] if ids else None

    @property
    def review_note(self):
        return '; '.join(dict.fromkeys(self.notas))[:255] or None

    def anotar(self, nota):
        self.notas.append(nota)


def pago_de_fila(fila):
    """El `Pago` de una fila de `FinancialSale` (o de cualquier objeto con sus columnas)."""
    raw = fila.raw_data if isinstance(getattr(fila, 'raw_data', None), dict) else {}
    codigo, tipo = SheetsService.parse_tipo_pago(fila.tipo_pago or raw.get('tipo_pago'))
    codigo = codigo or CODIGO_DE_LABEL.get(_program_from_examen(fila.examen)) or _programa_del_texto(fila.tipo_pago)
    c = copia(fila)
    claves = claves_de_cliente(fila.client_id, c['mail'], c['instagram'], c['nombre'], getattr(fila, 'person_uuid', None))
    return Pago(id=fila.id, claves=claves,
                programa=codigo, tipo=tipo, dia=_dia(fila.date), client_id=fila.client_id,
                vendedor=fila.email_vendedor, setter=fila.setter,
                monto=float(fila.monto) if fila.monto is not None else None)


def _programa_del_texto(texto):
    """El programa nombrado en el texto del tipo de pago (p. ej. «Ace Learner»), o None."""
    texto = str(texto or '').lower()
    return next((codigo for palabra, codigo in PALABRAS_DE_PROGRAMA.items() if palabra in texto), None)


def _abre_venta(abierta, pago):
    """¿Este pago empieza una venta nueva, o se suma a la `abierta`? Solo renovación y upsell
    abren otra: cada venta tiene un único primer pago."""
    return pago.tipo in KIND_DE_TIPO or abierta is None


def decidir(abierta, pago):
    """(¿abre una venta nueva?, notas para revisar) de `pago` frente a la venta `abierta` del mismo
    cliente y programa (None si no tiene). La usa cada pago nuevo (`sale_service`)."""
    if not pago.tipo:
        return abierta is None, [NOTA_SIN_TIPO]
    if _abre_venta(abierta, pago):
        return True, [NOTA_CUOTA_SIN_VENTA] if pago.tipo == 'cuota' else []
    if not abierta.pagos:  # la venta declarada con su plan, todavía sin cobros: este es el primero
        return False, []
    notas = []
    primero = abierta.pagos[0].dia
    if pago.tipo in ('completo', 'parcial') and primero and pago.dia and (pago.dia - primero).days > DIAS_RESTO_TARDE:
        notas.append(NOTA_RESTO_TARDE)
    if pago.tipo in ('completo', 'parcial', 'seña') and 'completo' in abierta.tipos             and not (abierta.kind == 'new' and _misma_venta(abierta.ultimo_de_venta, pago.dia)):
        notas.append(NOTA_OTRO_PRIMER_PAGO)
    if pago.tipo == 'cuota':
        primero = abierta.pagos[0].dia
        if abierta.solo_sena and pago.dia and primero and not es_primera_cuota(primero, pago.dia):
            notas.append(NOTA_CUOTA_TARDE)
        if abierta.tipos[0] == 'completo' and 'parcial' not in abierta.tipos:
            notas.append(NOTA_CUOTA_DE_COMPLETO)
    return False, notas
