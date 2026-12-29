// Revisa un mockup sin abrir el navegador: node revisar.mjs <archivo.html>
// Corre su código con una página simulada, toca al azar los botones que dibuja (data-a) y mira que nunca falle ni quede
// en blanco. No ve el diseño: superposiciones, cortes y contraste se revisan leyendo el CSS.
import fs from 'node:fs';
import vm from 'node:vm';

const file = process.argv[2];
if (!file) { console.error('Falta el archivo: node revisar.mjs <archivo.html>'); process.exit(2); }
const html = fs.readFileSync(file, 'utf8');
const bad = new Set();
const warn = new Set();

// Nombres que el navegador no deja redeclarar: un «const top» suelto deja la página en blanco.
const FIXED = ['top', 'window', 'document', 'location'];
const VOID = new Set(['br', 'hr', 'img', 'input', 'link', 'meta', 'rect', 'path', 'circle', 'line', 'source']);

function checkHtml(h, where) {
    if (/\bundefined\b|\bNaN\b|\[object /.test(h)) bad.add(`${where}: dibuja un valor vacío (undefined, NaN u objeto)`);
    const open = [];
    for (const [, close, tag, self] of h.matchAll(/<(\/?)([a-z][a-z0-9]*)(?:"[^"]*"|[^">])*?(\/?)>/gi)) {
        const t = tag.toLowerCase();
        if (self || VOID.has(t)) continue;
        if (!close) open.push(t);
        else if (open.pop() !== t) { bad.add(`${where}: etiqueta mal cerrada </${t}>`); return; }
    }
    if (open.length) bad.add(`${where}: quedó abierta <${open.pop()}>`);
}

const nodes = {};
const listeners = {};
const node = id => (nodes[id] ??= {
    id, innerHTML: '', outerHTML: '', textContent: '', dataset: {}, style: {}, focus() {}, scrollIntoView() {}, setAttribute() {}, removeAttribute() {}, append() {},
    classList: { toggle: () => true, add() {}, remove() {}, contains: () => false }, addEventListener() {}, querySelector: () => null, querySelectorAll: () => [],
});
const on = (type, fn) => (listeners[type] ??= []).push(fn);
const sandbox = vm.createContext({ console, setTimeout: () => 0, setInterval: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0 });
sandbox.__doc = { getElementById: node, querySelector: q => (/^#[\w-]+$/.test(q) ? node(q.slice(1)) : null), querySelectorAll: () => [], addEventListener: on, documentElement: node('html'), body: node('body'), createElement: () => node('nuevo') };
sandbox.__on = on;
vm.runInContext(`globalThis.addEventListener = __on; globalThis.scrollTo = () => {}; globalThis.matchMedia = () => ({ matches: false, addEventListener() {} });
    globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
    const def = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: false });
    def('document', __doc); def('window', globalThis); def('top', globalThis); def('location', { href: '', hash: '', search: '' });`.replace('const def', 'var def'), sandbox);

const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
scripts.forEach((code, i) => {
    try { vm.runInContext(code, sandbox, { filename: `script ${i + 1}` }); } catch (e) {
        bad.add(`script ${i + 1}: ${e.message}${FIXED.some(n => e.message.includes(`'${n}'`)) ? ' (nombre reservado del navegador: usá otro)' : ''}`);
    }
});

const drawn = () => Object.values(nodes).map(n => n.innerHTML).join('\n');
let clicks = 0;
const seen = new Set();
if (!bad.size && scripts.length) {
    if (!drawn().trim() && !/<main[^>]*>\s*\S/.test(html.replace(/<main[^>]*>\s*<\/main>/g, ''))) bad.add('no dibuja nada al abrir');
    let seed = 7;
    const rnd = n => (seed = (seed * 48271) % 2147483647) % n;
    for (; clicks < 4000 && !bad.size; clicks++) {
        const btns = [...drawn().matchAll(/<button\b((?:"[^"]*"|[^">])*)>/g)].map(m => m[1]).filter(a => !/(^|\s)disabled(\s|=|$)/.test(a.replace(/"[^"]*"/g, '""')));
        const acts = [...new Set(btns.map(a => a.match(/data-a="([^"]*)"/)?.[1]).filter(Boolean))];
        if (!acts.length) break;
        const fresh = acts.filter(a => !seen.has(a));
        const act = (fresh.length && rnd(3) ? fresh : acts)[rnd((fresh.length && seed % 3 ? fresh : acts).length)] ?? acts[0];
        seen.add(act);
        const btn = { id: '', dataset: { a: act }, tagName: 'BUTTON', closest: s => (s.includes('button') || s.includes('data-a') ? btn : null), setAttribute() {}, classList: node('x').classList };
        try { (listeners.click || []).forEach(fn => fn({ target: btn, preventDefault() {}, stopPropagation() {} })); } catch (e) { bad.add(`al tocar «${act}»: ${e.message}`); }
        for (const n of Object.values(nodes)) checkHtml(n.innerHTML, `después de «${act}», en #${n.id}`);
    }
}
Object.values(nodes).forEach(n => checkHtml(n.innerHTML, '#' + n.id));

if (/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(html)) bad.add('tiene emojis');
if (!/name="viewport"/.test(html)) bad.add('falta el viewport: en el teléfono se ve achicado');
if (!/prefers-reduced-motion/.test(html) && /transition|animation/.test(html)) warn.add('tiene animaciones y no respeta prefers-reduced-motion');
if (!/focus-visible/.test(html)) warn.add('no define cómo se ve el foco del teclado');
if (!/addEventListener\('error'/.test(html)) warn.add('si el código falla, la página queda en blanco sin decir por qué');

for (const w of warn) console.log('Aviso:', w);
for (const b of bad) console.log('Mal:', b);
console.log(bad.size ? 'Con errores.' : `Bien: ${clicks} toques sobre ${seen.size} acciones distintas, sin fallas.`);
process.exit(bad.size ? 1 : 0);
