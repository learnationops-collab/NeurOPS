"""Las reglas con que la extensión «Work» lee WhatsApp Web y el Meet (ADR-W553, ADR-W561).

La extensión es una cáscara: los selectores viven acá y le llegan como datos (`/api/ext/config`). Si WhatsApp o Google
cambian su página, se corrige acá y sale con el despliegue de Work, sin versión nueva de la extensión.

`VERSION_MINIMA`: la cáscara más vieja que sigue sirviendo. Si cambia algo que la cáscara tiene que saber hacer (no un
selector), se sube la versión en `extension/manifest.json` y acá: la de zip le avisa a Dari que baje la nueva.
"""
import io
import json
import os
import zipfile

VERSION_MINIMA = '1.0.3'
CARPETA = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', '..', 'extension'))

WHATSAPP = {
    'chat': '#main',
    'titulo': '#main header span[dir="auto"]',
    # El subtítulo de un grupo lista a los miembros separados por coma ("Ana, +54 9 11 2345-6789, Tú").
    'miembros': '#main header span[title]',
    'caja': '#main footer div[contenteditable="true"]',
    'saliente': '#main .message-out',
    'lista': '#pane-side',
    'nombre_en_lista': '#pane-side span[title]',
    'yo': ['Tú', 'You', 'Vos'],
    'telefono': r'\+?\d[\d\s().-]{7,}\d',
    # Para sacar el link de invitación: abrir la info del grupo y tocar «Invitar con enlace».
    'link': {
        'abrir_info': '#main header [role="button"]',
        'invitar': r'^(Invitar (al grupo )?(mediante|con) (un )?enlace|Invite (to group )?via link)',
        'patron': r'https://chat\.whatsapp\.com/[A-Za-z0-9]{10,}',
        'cerrar': '[data-icon="x"], [data-icon="close"], [aria-label="Cerrar"], [aria-label="Close"]',
        'espera_ms': 6000,
    },
    # Para leer a todos los miembros (ADR-W653): la info del grupo dice cuántos son y «Ver todos» abre la lista, que
    # solo tiene en la página las filas que se ven: hay que recorrerla.
    'lista_completa': {
        'total': r'^(?:\D{0,20}·\s*)?(\d[\d.,]*)\s*(?:miembros|participantes|integrantes|members|participants)$',
        'ver_todos': r'^(?:Ver todos?|View all)\b.*\d',
        # Fuera de la lista de chats y de los mensajes: un mensaje puede decir «200 participantes».
        'fuera': '#main, #pane-side',
        'dialogo': '[role="dialog"]',
        'fila': '[role="listitem"], [role="row"]',
        'nombre': 'span[title], span[dir="auto"]',
        'pausa_ms': 350,
        'tope_ms': 90000,
    },
}

MEET = {
    # Primero el número del botón de personas; si no aparece, cuenta los mosaicos.
    'aria': [r'(\d+)\s*(participantes|personas|participants|people)', r'(participantes|personas|participants|people)\D{0,12}(\d+)'],
    'numero': ['div.uGOf1d', '[data-participant-count]'],
    'mosaicos': '[data-participant-id]',
    # El mosaico que junta al resto: «24 más», «+24», «24 more».
    'mas': r'^(?:\+\s*(\d+)|(\d+)\s*(?:más|mas|more|others|otros))$',
    'excluir': 2,  # Mario y Dari
    'cada_segundos': 15,
    'enviar_cada_segundos': 60,
}


def version_actual():
    try:
        with open(os.path.join(CARPETA, 'manifest.json'), encoding='utf-8') as f:
            return json.load(f).get('version')
    except (OSError, ValueError):
        return None


def config(base):
    return {
        'version_minima': VERSION_MINIMA,
        'version_ultima': version_actual(),
        'descarga': f'{base}/api/ext/descargar',
        'whatsapp': WHATSAPP,
        'meet': MEET,
    }


def zip_de_la_extension():
    """La carpeta `extension/` en un zip, para cargarla descomprimida en Chrome."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, 'w', zipfile.ZIP_DEFLATED) as z:
        for raiz, _, archivos in os.walk(CARPETA):
            for nombre in archivos:
                ruta = os.path.join(raiz, nombre)
                z.write(ruta, os.path.join('work-extension', os.path.relpath(ruta, CARPETA)))
    buf.seek(0)
    return buf
