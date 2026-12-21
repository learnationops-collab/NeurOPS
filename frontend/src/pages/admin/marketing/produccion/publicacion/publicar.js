import api from '../../../../../services/api';
import { conector } from '../datos/api';
import { actualizar, coleccionDe, docDe, guardar } from '../datos/store';
import { idDeDrive } from '../edicion/drive';
import { claveCombo } from '../datos/modelo';
import { cfgDe, keywordsDeCampana, nombreConjunto, pedidoAnuncio, pedidoCampana, pedidoConjunto } from './metaPedidos';

const META = 'Meta Ads MCP';
const esperar = (ms) => new Promise((r) => { setTimeout(r, ms); });
const ahora = () => new Date().toISOString();
const slug = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const metaDe = (criterios) => criterios?.['@nomenclatura']?.meta || {};
export const embudoDe = (c) => (c.destino === 'web' || c.vaCta === 'launch' ? 'workshop' : 'setting');

/** El archivo de Drive del video de un anuncio (el pegado al anuncio, o el de su combinación). */
export function archivoDe(ad) {
    if (ad.link) return { id: idDeDrive(ad.link), nombre: ad.linkNombre || '' };
    const c = docDe('creativos', ad.creativoId);
    const v = c?.linksCombo?.[claveCombo(ad.hookId, ad.ctaIds?.length ? ad.ctaIds : [ad.ctaId])];
    return v?.u ? { id: v.id || idDeDrive(v.u), nombre: v.n || '' } : null;
}

/** Cambia un valor de un criterio (Campaña o Conjunto): los criterios se guardan con el documento entero. */
function ponerValor(critId, valId, cambio, nuevo) {
    const doc = docDe('criterios', critId) || { nombre: critId === 'campana' ? 'Campaña' : 'Conjunto', valores: [] };
    const valores = [...(doc.valores || [])];
    const i = valores.findIndex((v) => v.id === valId);
    if (i >= 0) valores[i] = { ...valores[i], ...cambio };
    else valores.push({ id: valId, ...nuevo, ...cambio });
    guardar('criterios', critId, { ...doc, valores });
}
export const ponerCfgCampana = (valId, cfg) => {
    const actual = (docDe('criterios', 'campana')?.valores || []).find((v) => v.id === valId);
    ponerValor('campana', valId, { cfg: { ...(actual?.cfg || {}), ...cfg } });
};

/** Sube a Meta el video de cada anuncio que todavía no lo tiene, y espera a que estén listos. */
async function videos(ads, cuenta, alPaso) {
    const out = {};
    const pendientes = [];
    ads.forEach((a) => {
        const arch = archivoDe(a);
        if (a.videoMeta?.id && (!arch || a.videoMeta.archivo === arch.id)) out[a.id] = a.videoMeta;
        else if (!arch?.id) throw new Error(`«${a.codigo}» no tiene el video de Drive.`);
        else pendientes.push({ a, arch });
    });
    let hechos = ads.length - pendientes.length;
    alPaso({ fase: 'videos', hechos, total: ads.length });
    await Promise.all(pendientes.map(({ a, arch }) => api.post('/marketing-app/video', { ad_id: a.id, archivo_id: arch.id, nombre: arch.nombre || `${a.codigo}.mp4`, cuenta })));
    const fin = Date.now() + 20 * 60 * 1000;
    while (pendientes.some(({ a }) => !out[a.id])) {
        if (Date.now() > fin) throw new Error('Meta tarda demasiado en procesar los videos: probá en unos minutos.');
        await esperar(5000);  
        for (const { a } of pendientes) {  
            if (out[a.id]) continue;  
            const { data: st } = await api.get(`/marketing-app/video/${a.id}`);  
            if (st.estado === 'error') throw new Error(`El video de «${a.codigo}»: ${st.mensaje}`);
            if (st.estado === 'listo') { out[a.id] = { id: st.video_id, foto: st.foto }; hechos += 1; alPaso({ fase: 'videos', hechos, total: ads.length }); }
        }
    }
    return out;
}

/**
 * Publica: videos → campaña (la de Meta si ya existe, o una nueva) → un conjunto por grupo con su keyword →
 * anuncios, todo en pausa; después guarda keyword y embudo en Work y, si `activar`, lo prende y pasa a Testeo.
 * `conjuntos`: [{ kw, ads }]. `alPaso({fase, hechos, total, texto})` va contando.
 */
export async function publicar({ campana, conjuntos, activar, alPaso }) {
    const criterios = coleccionDe('criterios');
    const meta = metaDe(criterios);
    const salas = criterios['@salas'];
    const cuenta = meta.cuenta?.id;
    const c = cfgDe(campana);
    const ads = conjuntos.flatMap((j) => j.ads);
    // Las keywords que el texto de la campaña puede traer escritas: las de sus otros conjuntos y las de este envío.
    const otras = [...keywordsDeCampana(criterios.conjunto, campana.id), ...conjuntos.map((j) => String(j.kw || '').toUpperCase())];
    const vids = await videos(ads, cuenta, alPaso);

    let campanaMeta = campana.metaId;
    const nueva = !campanaMeta;
    const nuevos = { conjuntos: [], anuncios: [] };
    if (nueva) {
        alPaso({ fase: 'campana', texto: 'Creando la campaña' });
        campanaMeta = String((await conector(META, 'ads_create_campaign', pedidoCampana(campana, c, cuenta))).campaign_id);
        ponerValor('campana', campana.id, { metaId: campanaMeta });
    }
    const publicados = [];
    let n = 0;
    for (const j of conjuntos) {  
        const nombre = nombreConjunto(j.kw, c);
        alPaso({ fase: 'conjuntos', texto: nombre });
        const conj = await conector(META, 'ads_create_ad_set', pedidoConjunto(c, nombre, campanaMeta, meta, cuenta));  
        nuevos.conjuntos.push(String(conj.ad_set_id));
        const conjId = `${slug(j.kw)}-${Date.now().toString(36)}`;
        ponerValor('conjunto', conjId, { metaId: String(conj.ad_set_id) }, { label: `${j.kw} · ${campana.label}`, campana: campana.id, kw: j.kw });
        for (const a of j.ads) {  
            alPaso({ fase: 'anuncios', hechos: n, total: ads.length, texto: a.codigo });
            const r = await conector(META, 'ads_create_ad', pedidoAnuncio(c, a, j.kw, conj.ad_set_id, vids[a.id], meta, salas, cuenta, otras));  
            actualizar('ads', a.id, { metaId: String(r.ad_id), criterios: { campana: campana.id, conjunto: conjId }, destino: 'meta', kw: j.kw });
            nuevos.anuncios.push(String(r.ad_id));
            publicados.push({ meta_ad_id: String(r.ad_id), nombre: a.codigo, clave: j.kw, embudo: embudoDe(c) });
            n += 1;
        }
    }
    alPaso({ fase: 'work', texto: 'Guardando keyword y embudo en Work' });
    await api.post('/marketing-app/publicados', { anuncios: publicados, meta_campana_id: campanaMeta });
    if (activar) {
        alPaso({ fase: 'activar', texto: 'Prendiendo en Meta' });
        // Una campaña nueva se prende entera (todo lo de adentro es nuevo). En una que ya existía se prende solo lo
        // creado ahora: activarla entera prendería también lo que se apagó a propósito.
        if (nueva) await conector(META, 'ads_activate_entity', { ad_account_id: cuenta, entity_id: campanaMeta, entity_type: 'campaign', publish_as_active: true });
        else {
            for (const id of [...nuevos.anuncios, ...nuevos.conjuntos]) {  
                const tipo = nuevos.anuncios.includes(id) ? 'ad' : 'ad_set';
                await conector(META, 'ads_activate_entity', { ad_account_id: cuenta, entity_id: id, entity_type: tipo });  
            }
        }
        ponerValor('campana', campana.id, { metaActiva: ahora() });
        ads.forEach((a) => actualizar('ads', a.id, { estado: 'testeo' }));
    }
    alPaso({ fase: 'listo', hechos: ads.length, total: ads.length });
    return { campanaMeta, anuncios: publicados.length };
}
