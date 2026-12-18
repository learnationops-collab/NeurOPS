// Repite `fn` cada `ms` mientras la pestaña se ve (ADR-W607). Con la pestaña oculta no pide nada: más del 85% del
// servidor se iba en pantallas que preguntaban solas, aunque nadie las mirara. Al volver a la pestaña, si ya pasó
// el intervalo, pide en el momento. Quien la usa hace el primer pedido; devuelve la función que la apaga.
export default function cadaVisible(fn, ms) {
    let ultima = Date.now();
    const correr = () => { ultima = Date.now(); fn(); };
    const id = setInterval(() => { if (!document.hidden) correr(); }, ms);
    const alVolver = () => { if (!document.hidden && Date.now() - ultima >= ms) correr(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', alVolver); };
}
