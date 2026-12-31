// La ciudad de noche del Portal (diseño «Home Learnation», Mario, 31/12/2026): cinco edificios, uno por grupo, sobre el agua.
// Los edificios son un SVG (ciudad.svg) y, encima de un lienzo WebGL2, el cielo, la luna y el reflejo (sombra.js). `quieta` (modo
// liviano, simulando o con «reducir movimiento») no usa WebGL ni mueve nada: queda la ilustración plana del mismo SVG.

import { useEffect, useRef, useState } from 'react';
import ciudad from './ciudad.svg?raw';
import { DRAW, VERT } from './sombra';

const CUADRO_MS = 31;           // ~30 cuadros por segundo
const CUADRO_SIN_PLACA_MS = 240; // sin placa de video, apenas se mueve
const HTML = { __html: ciudad };

// Los edificios (o solo sus ventanas encendidas) en una imagen, para que el agua los refleje.
function dibujar(svg, soloLuces) {
    const copia = svg.cloneNode(true);
    const texto = new XMLSerializer();
    const partes = [...copia.querySelectorAll(soloLuces ? '.pc-lit' : '.pc-land, .pc-city')].map((e) => {
        // Las ventanas están dentro del grupo de su edificio: sin su lugar, se reflejarían en otro lado.
        const lugar = soloLuces ? e.parentNode.getAttribute('transform') : null;
        e.removeAttribute('class');
        const t = texto.serializeToString(e);
        return lugar ? `<g transform="${lugar}">${t}</g>` : t;
    });
    const src = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="2700" height="600" viewBox="-180 160 1800 400">${
        texto.serializeToString(copia.querySelector('defs'))}${partes.join('')}</svg>`;
    return new Promise((ok, no) => {
        const im = new Image();
        im.onload = () => {
            const c = document.createElement('canvas');
            c.width = 2700; c.height = 600;
            c.getContext('2d').drawImage(im, 0, 0, 2700, 600);
            ok(c);
        };
        im.onerror = no;
        im.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(src)}`;
    });
}

/** Arranca la escena en el lienzo. `encendido()`: el edificio prendido. `alCambiar(viva)`: si el WebGL está andando. */
function arrancar(cv, svg, encendido, alCambiar) {
    const gl = cv.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return null;
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, DRAW]].forEach(([tipo, fuente]) => {
        const x = gl.createShader(tipo);
        gl.shaderSource(x, fuente); gl.compileShader(x); gl.attachShader(p, x);
    });
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    gl.useProgram(p);
    gl.bindVertexArray(gl.createVertexArray());
    const lugar = (n) => gl.getUniformLocation(p, n);
    const u = { res: lugar('uRes'), t: lugar('uT'), hot: lugar('uHot'), luz: lugar('uLuz') };
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);

    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const sinPlaca = /swiftshader|llvmpipe|software|basic render/i.test(info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '');
    const cada = sinPlaca ? CUADRO_SIN_PLACA_MS : CUADRO_MS;
    const calor = [0, 0, 0, 0, 0];
    let raf = 0, ultimo = 0, escala = sinPlaca ? 0.5 : 1, lentos = 0, muerta = false, lista = false;

    const cuadro = (ahora) => {
        if (muerta) return;
        raf = requestAnimationFrame(cuadro);
        const dt = ahora - ultimo;
        if (dt < cada) return;
        ultimo = ahora;
        // Si el equipo no llega, se pinta más chico.
        if (lista && !sinPlaca && dt < 1000) {
            lentos = dt > 60 ? lentos + 1 : Math.max(0, lentos - 1);
            if (lentos > 20 && escala > 0.45) { escala *= 0.8; lentos = 0; }
        }
        const d = Math.min(devicePixelRatio || 1, 1.5) * escala;
        const w = Math.max(1, Math.round(cv.clientWidth * d)), h = Math.max(1, Math.round(cv.clientHeight * d));
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        for (let i = 0; i < 5; i += 1) calor[i] += ((encendido() === i ? 1 : 0) - calor[i]) * 0.16;
        gl.viewport(0, 0, w, h);
        gl.uniform2f(u.res, w, h);
        gl.uniform1f(u.t, (ahora / 1000) % 3600);
        gl.uniform1fv(u.hot, calor);
        gl.uniform1f(u.luz, 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (!lista) { lista = true; alCambiar(true); }
    };

    Promise.all([dibujar(svg, false), dibujar(svg, true)]).then((imagenes) => {
        if (muerta) return;
        imagenes.forEach((c, i) => {
            gl.activeTexture(gl.TEXTURE0 + i);
            gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
            gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c);
            [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]
                .forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
            gl.uniform1i(lugar(`a${i}`), i);
        });
        raf = requestAnimationFrame(cuadro);
    }).catch(() => { /* sin las imágenes queda la ilustración plana */ });

    const perdida = (e) => { e.preventDefault(); muerta = true; cancelAnimationFrame(raf); alCambiar(false); };
    cv.addEventListener('webglcontextlost', perdida);
    return () => {
        muerta = true;
        cancelAnimationFrame(raf);
        cv.removeEventListener('webglcontextlost', perdida);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
}

/** encendido: el edificio prendido (0 a 4). hay: los edificios que se pueden tocar. onElegir(i): se tocó uno. */
export default function Escena({ encendido, hay, quieta = false, onElegir }) {
    const caja = useRef(null);
    const actual = useRef(encendido);
    const [viva, setViva] = useState(false);
    useEffect(() => { actual.current = encendido; }, [encendido]);

    useEffect(() => {
        if (quieta) return undefined;
        // Un lienzo nuevo cada vez: uno con el contexto ya soltado no vuelve a pintar.
        const cv = document.createElement('canvas');
        cv.className = 'pc-gl';
        caja.current.prepend(cv);
        const parar = arrancar(cv, caja.current.querySelector('.pc-art'), () => actual.current, setViva);
        return () => { parar?.(); cv.remove(); setViva(false); };
    }, [quieta]);

    const tocar = (e) => {
        const g = e.target.closest?.('[data-g]');
        if (g && hay.includes(Number(g.dataset.g))) onElegir(Number(g.dataset.g));
    };
    return (
        <div ref={caja} className={`pc-escena${viva ? ' pc-escena--viva' : ''} ${hay.map((i) => `pc-hay-${i}`).join(' ')}`}
            data-encendido={encendido} aria-hidden="true" onClick={tocar}>
            {/* El SVG es nuestro (ciudad.svg), no lleva nada de afuera. */}
            <div className="pc-dibujo" dangerouslySetInnerHTML={HTML} />
        </div>
    );
}
