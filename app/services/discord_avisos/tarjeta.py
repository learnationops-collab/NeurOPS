"""Un aviso con la forma de siempre: en el texto, solo lo que se busca después en Discord (nombre y número de
la persona) y a quién se etiqueta; todo lo demás, en la tarjeta (templates/reports/aviso.html).

`Aviso` lleva los datos ya resueltos: el hilo que arma la imagen no toca la base.
"""
from dataclasses import dataclass, field

from app.services.discord_avisos import envio

# Color de la tarjeta (rgb) y del embed (int) por tono.
TONOS = {
    'verde': ('47,191,143', 0x2FBF8F),
    'azul': ('78,139,216', 0x4E8BD8),
    'amarillo': ('217,164,65', 0xD9A441),
    'rojo': ('232,92,74', 0xE85C4A),
    'gris': ('127,140,168', 0x7F8CA8),
}


def corto(texto, n):
    texto = str(texto or '').strip()
    return texto if len(texto) <= n else texto[: n - 1] + '…'


@dataclass
class Aviso:
    emoji: str
    titulo: str
    nombre: str
    telefono: str = ''
    evento: str = ''
    estado: str = ''
    tono: str = 'gris'
    chips: list = field(default_factory=list)   # [{'icono' | 'marca', 'texto'}]
    cajas: list = field(default_factory=list)   # [{'titulo', 'valor', 'sub', 'color', 'icono'}]
    tiles: list = field(default_factory=list)   # [{'icono', 'titulo', 'sub'}]
    pie: str = ''
    menciones: list = field(default_factory=list)  # IDs de Discord
    correos: list = field(default_factory=list)  # a quién etiqueta en Ágora (sus cuentas), tenga o no Discord (ADR-W509)
    texto_extra: str = ''  # va debajo, en el texto (una nota larga que no entra en la imagen)
    encabezado: str = ''  # si está, es todo el texto con las etiquetas detrás (la venta en #📋-reportes)
    plantilla: str = 'aviso'  # 'venta' dibuja templates/reports/venta.html con `extra`
    extra: dict = field(default_factory=dict)

    def cuerpo(self):
        if self.encabezado:
            ids = list(dict.fromkeys(i for i in self.menciones if i))
            texto = self.encabezado + (' · ' + ' '.join(f'<@{i}>' for i in ids) if ids else '')
            return {'content': corto(texto, 1990), 'allowed_mentions': {'users': ids}}
        partes = [f'{self.emoji} **{self.titulo}**', self.nombre, self.telefono]
        texto = ' · '.join(p for p in partes if p)
        ids = list(dict.fromkeys(i for i in self.menciones if i))
        if ids:
            texto = ' '.join(f'<@{i}>' for i in ids) + ' ' + texto
        if self.texto_extra:
            texto += '\n' + self.texto_extra
        return {'content': corto(texto, 1990), 'allowed_mentions': {'users': ids}}

    def datos_de_tarjeta(self):
        return {'rgb': TONOS[self.tono][0], 'evento': self.evento or self.titulo, 'nombre': self.nombre,
                'estado': self.estado, 'chips': self.chips, 'cajas': self.cajas, 'tiles': self.tiles, 'pie': self.pie, **self.extra}

    def para_academia(self):
        """Los datos de la tarjeta del chat de la Academia (academia.py): los mismos de la imagen."""
        return {
            'titulo': self.titulo, 'nombre': self.nombre, 'telefono': self.telefono, 'estado': self.estado,
            'tono': {'verde': 'verde', 'rojo': 'rojo', 'amarillo': 'ambar', 'azul': 'azul'}.get(self.tono),
            'chips': [{'texto': c.get('texto', '')} for c in self.chips if c.get('texto')],
            'cajas': [{'titulo': c.get('titulo', ''), 'valor': str(c.get('valor', '')), 'sub': c.get('sub', '')} for c in self.cajas],
            'tiles': [{'titulo': t.get('titulo', ''), 'sub': t.get('sub', '')} for t in self.tiles],
            'texto': self.texto_extra, 'pie': self.pie or 'Work',
            # La venta entera (sello, avance, plan de cuotas, closer, setter, fuente, segmento): la dibuja
            # x-chat.venta-card en la Academia (ADR-W505). Sin ella, el chat cae en la tarjeta genérica.
            **({'venta': self.extra} if self.plantilla == 'venta' and self.extra else {}),
            **({'menciones': list(dict.fromkeys(c for c in self.correos if c))} if self.correos else {}),
        }

    def embed(self):
        """El aviso sin imagen (si Chromium falla): las cajas y las fichas como campos."""
        campos = [{'name': b['titulo'], 'value': corto(f"{b['valor']}" + (f" · {b['sub']}" if b.get('sub') else ''), 1024),
                   'inline': True} for b in self.cajas]
        campos += [{'name': corto(t['titulo'], 256), 'value': corto(t.get('sub') or '-', 1024), 'inline': False}
                   for t in self.tiles]
        titulo = f'{self.evento or self.titulo}: {self.nombre}' + (f' · {self.estado}' if self.estado else '')
        return {'title': corto(titulo, 256), 'color': TONOS[self.tono][1], 'fields': campos[:25],
                'footer': {'text': self.pie or 'NeurOPS'}}


def avisar(canal, aviso, etiqueta='DISCORD', en_hilo=True):
    """Manda el aviso al canal. True si salió (o se encoló). Nunca lanza."""
    from app.services.report_image_service import ReportImageService

    datos = aviso.datos_de_tarjeta()
    kw = {'embed': aviso.embed(), 'color': TONOS[aviso.tono][1], 'etiqueta': etiqueta, 'academia': aviso.para_academia()}
    generar = ReportImageService.generate_venta_card if aviso.plantilla == 'venta' else ReportImageService.generate_aviso_card
    armar = lambda: generar(datos)  # noqa: E731
    if en_hilo:
        return envio.despachar(canal, aviso.cuerpo(), armar, **kw)
    return envio.enviar(canal, aviso.cuerpo(), armar, **kw)
