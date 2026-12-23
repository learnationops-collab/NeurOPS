// Lo que se le manda a Meta al publicar, igual que Learnation Marketing (pagina.html: entradaCampana, entradaConjunto,
// entradaAnuncio). La configuración de cada campaña vive en el valor del criterio «Campaña» (`cfg`); la conexión
// (cuenta, página, Instagram, píxel, utm, plantillas de conversación) en `criterios/@nomenclatura.meta`.

export const CAMP_DEF = {
    objetivo: 'ventas', destino: 'dm', meta: 'conversaciones', presupuesto: 20, nivel: 'conjunto', publico: 'manual',
    paises: [], edadMin: 27, edadMax: 40, genero: 'todos', idioma: 'auto', ubicacion: 'manual',
    ubic: ['ig-feed', 'ig-stories', 'ig-reels'], adTexto: '', adTitulo: '', adLink: '', adCta: '',
};
export const OBJETIVOS = [['ventas', 'Ventas'], ['leads', 'Leads'], ['trafico', 'Tráfico'], ['interaccion', 'Interacción'], ['reconocimiento', 'Reconocimiento']];
export const DESTINOS = [['dm', 'DM de Instagram'], ['whatsapp', 'WhatsApp'], ['messenger', 'Messenger'], ['web', 'Sitio web']];
export const UBICACIONES = [['ig-feed', 'IG Feed'], ['ig-stories', 'IG Stories'], ['ig-reels', 'IG Reels'], ['ig-explorar', 'IG Explorar'],
    ['ig-perfil', 'IG Perfil'], ['fb-feed', 'FB Feed'], ['fb-stories', 'FB Stories'], ['fb-reels', 'FB Reels']];
export const PAISES = ['MX', 'PE', 'CO', 'EC', 'PA', 'CL', 'AR', 'ES', 'US', 'BO', 'VE', 'GT', 'CR', 'DO', 'UY', 'PY'];

const META_OBJ = { ventas: 'OUTCOME_SALES', leads: 'OUTCOME_LEADS', trafico: 'OUTCOME_TRAFFIC', interaccion: 'OUTCOME_ENGAGEMENT', reconocimiento: 'OUTCOME_AWARENESS' };
const META_DEST = { dm: 'INSTAGRAM_DIRECT', whatsapp: 'WHATSAPP', messenger: 'MESSENGER', web: 'WEBSITE' };
const META_EVENTO = { lead: 'LEAD', compra: 'PURCHASE', registro: 'COMPLETE_REGISTRATION' };
const META_POS = { 'ig-feed': ['instagram', 'stream'], 'ig-stories': ['instagram', 'story'], 'ig-reels': ['instagram', 'reels'],
    'ig-explorar': ['instagram', 'explore'], 'ig-perfil': ['instagram', 'profile_feed'], 'fb-feed': ['facebook', 'feed'],
    'fb-stories': ['facebook', 'story'], 'fb-reels': ['facebook', 'facebook_reels'] };
const CTA_MSJ = { dm: 'INSTAGRAM_MESSAGE', whatsapp: 'WHATSAPP_MESSAGE', messenger: 'MESSAGE_PAGE' };
const LINK_MSJ = { dm: 'https://www.instagram.com/', whatsapp: 'https://api.whatsapp.com/send', messenger: 'https://fb.com/messenger_doc/' };
const PAISES_ES = ['MX', 'PE', 'CO', 'EC', 'PA', 'CL', 'ES', 'AR', 'VE', 'BO', 'PY', 'UY', 'CR', 'GT', 'HN', 'SV', 'NI', 'DO', 'PR', 'CU'];
const SALA_URL = 'https://institute.thelearnation.com/clase-hero/';

export const cfgDe = (campana) => ({ ...CAMP_DEF, ...(campana?.cfg || {}) });
// Lo que un conjunto puede cambiar de su campaña (`cfg` de su valor en el criterio Conjunto); el resto lo hereda.
const DEL_CONJUNTO = ['destino', 'meta', 'presupuesto', 'publico', 'paises', 'edadMin', 'edadMax', 'genero', 'intereses', 'excluir', 'idioma', 'ubicacion', 'ubic'];
export function cfgDeConjunto(campana, conjunto) {
    const base = cfgDe(campana);
    DEL_CONJUNTO.forEach((k) => { if (conjunto?.cfg?.[k] != null && !(k === 'presupuesto' && base.nivel === 'campana')) base[k] = conjunto.cfg[k]; });
    return base;
}
export const esWeb = (c) => c.destino === 'web';
const idiomaEspanol = (c) => (c.idioma === 'es' ? true : c.idioma === 'todos' ? false : (c.paises || []).some((p) => !PAISES_ES.includes(p)));

/** Mayúsculas sin tildes, sin «|» ni «·» (los nombres de Meta se separan con « | »). */
export const codTxt = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[|·]/g, ' ').replace(/\s+/g, ' ').trim().toUpperCase();
const SIG_DEST = { dm: 'DM', whatsapp: 'WSP', web: 'WEB', messenger: 'MSG' };
const SIG_META = { conversaciones: 'CONV', lead: 'LEAD', compra: 'COMPRA', registro: 'REG', clics: 'CLICS' };
const geo = (c) => ((c.paises || []).length === 1 ? c.paises[0] : 'GRAL');

export const nombreCampana = (campana) => String(campana.label || 'Campaña').split('|').map(codTxt).filter(Boolean).join(' | ');
export const nombreConjunto = (kw, c) => [codTxt(kw), SIG_DEST[c.destino], SIG_META[c.meta], geo(c),
    c.publico === 'manual' ? `${c.edadMin}-${c.edadMax}` : 'ADV'].filter(Boolean).join(' | ');
export const nombreAnuncio = (ad) => String(ad.codigo || 'Anuncio').split(' · ').map(codTxt).filter(Boolean).join(' | ');

/** Las keywords de los otros conjuntos de una campaña (`criterios/conjunto`: la primera parte del nombre o su `kw`). */
export const keywordsDeCampana = (conjuntos, campanaId) => (conjuntos?.valores || []).filter((v) => v.campana === campanaId)
    .map((v) => String(v.kw || String(v.label || '').split(/[·|]/)[0]).trim().toUpperCase()).filter((k) => k.length > 2);

/**
 * El texto del anuncio: el de la campaña con su keyword. `{PALABRA}` se reemplaza, y también las keywords de los otros
 * conjuntos de la campaña (un texto que dice «Escribe RETENER» sale con MEMORY en el conjunto de MEMORY).
 */
export function textoConKeyword(texto, kw, otras = []) {
    const k = String(kw || '').toUpperCase();
    let t = String(texto || '').replace(/\{\s*PALABRA\s*\}/gi, k);
    if (!k) return t;
    [...new Set(otras)].filter((o) => o && o !== k).forEach((o) => {
        const re = new RegExp(`(^|[^A-ZÁÉÍÓÚÑÜ0-9])${o.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-ZÁÉÍÓÚÑÜ0-9])`, 'g');
        t = t.replace(re, (m0, pre) => pre + k);
    });
    return t;
}

/** La sala de la web de una keyword (`@salas`): su link lleva el `utm_term` de la sala. */
export function linkWeb(c, kw, salasDoc, meta) {
    const sala = (salasDoc?.salas || []).find((s) => codTxt(s.kw) === codTxt(kw));
    const utm = String(meta?.utm || '').trim().replace(/^\?/, '');
    if (sala) {
        const base = utm.replace(/(^|&)utm_term=[^&]*/g, '').replace(/^&+|&+$/g, '');
        return { link: String(sala.url || salasDoc.url || SALA_URL).trim(), tags: `${base ? `${base}&` : ''}utm_term=${String(sala.cod || '').toLowerCase()}`, sala };
    }
    return { link: String(c.adLink || '').trim(), tags: utm, sala: null };
}

/** El mensaje de bienvenida del DM: la plantilla de la keyword, o una nueva con el mismo saludo. */
export function conversacion(kw, meta) {
    const lista = meta?.plantillas || [];
    const k = codTxt(kw);
    let pl = lista.find((x) => codTxt(x.nombre) === k);
    if (!pl) {
        const base = lista.filter((x) => x.saludo && x.nombre && String(x.saludo).includes(x.nombre)).at(-1);
        pl = { nombre: kw, saludo: base ? String(base.saludo).split(base.nombre).join(kw)
            : `Hola {{user_first_name}}, Tocá el botón de abajo o escribí "${kw}" para recibir el acceso gratuito al material para pasar tu examen de residencia médica`,
        preguntas: [{ q: kw, r: '' }] };
    }
    const preguntas = (pl.preguntas || []).filter((q) => String(q.q || '').trim()).slice(0, 4);
    return JSON.stringify({ type: 'VISUAL_EDITOR', version: 2, landing_screen_type: 'welcome_message', media_type: 'text',
        text_format: { customer_action_type: 'ice_breakers', message: {
            ice_breakers: preguntas.map((q) => ({ title: String(q.q).trim().slice(0, 80), response: String(q.r || '').trim() })), quick_replies: [], text: pl.saludo } },
        user_edit: false, surface: 'visual_editor_new' });
}

/** Lo que falta para publicar con esta configuración (vacío = se puede). */
export function faltas(c, meta, conjuntos, salasDoc) {
    const f = [];
    if (!meta?.cuenta?.id || !meta?.pagina?.id || !meta?.ig?.id) f.push('la conexión con Meta (cuenta, página e Instagram)');
    if (!String(c.adTexto || '').trim()) f.push('el texto principal');
    if (!(c.paises || []).length) f.push('los países');
    if (!(+c.presupuesto >= 1)) f.push('el presupuesto (al menos US$ 1)');
    if (esWeb(c)) {
        if (!String(c.adTitulo || '').trim()) f.push('el título');
        if (!meta?.pixel?.id && c.meta !== 'clics') f.push('el píxel');
        if (conjuntos.some((j) => !linkWeb(c, j.kw, salasDoc, meta).link)) f.push('el link de la web');
    }
    if (conjuntos.some((j) => !String(j.kw || '').trim())) f.push('la keyword de cada conjunto');
    return f;
}

export const pedidoCampana = (campana, c, cuenta) => ({
    ad_account_id: cuenta, campaign_name: nombreCampana(campana), objective: META_OBJ[c.objetivo], buying_type: 'AUCTION', special_ad_categories: '[]',
    ...(c.nivel === 'campana' ? { campaign_daily_budget: Math.round((+c.presupuesto || 0) * 100) } : {}),
});

export function pedidoConjunto(c, nombre, campanaMetaId, meta, cuenta) {
    const tg = { geo_locations: { countries: [...(c.paises || [])] } };
    if (c.publico === 'manual') {
        tg.age_min = +c.edadMin;
        tg.age_max = +c.edadMax;
        if (c.genero === 'mujeres') tg.genders = [2]; else if (c.genero === 'hombres') tg.genders = [1];
        if (idiomaEspanol(c)) tg.locales = [7, 23];
        tg.targeting_automation = { advantage_audience: 0 };
    }
    if (c.ubicacion === 'manual') {
        const plats = new Set(); const ig = []; const fb = [];
        (c.ubic || []).forEach((u) => { const p = META_POS[u]; if (!p) return; plats.add(p[0]); (p[0] === 'instagram' ? ig : fb).push(p[1]); });
        tg.publisher_platforms = [...plats];
        if (ig.length) tg.instagram_positions = ig;
        if (fb.length) tg.facebook_positions = fb;
    }
    const inp = { ad_account_id: cuenta, campaign_id: campanaMetaId, ad_set_name: nombre, billing_event: 'IMPRESSIONS',
        destination_type: META_DEST[c.destino], targeting: JSON.stringify(tg) };
    if (c.publico === 'manual') inp.advantage_audience_off_reason = 'ADVERTISER_REQUESTED_OFF';
    if (esWeb(c)) {
        inp.optimization_goal = c.meta === 'clics' ? 'LINK_CLICKS' : 'OFFSITE_CONVERSIONS';
        if (c.meta !== 'clics') inp.promoted_object = JSON.stringify({ pixel_id: meta?.pixel?.id, custom_event_type: META_EVENTO[c.meta] || (c.objetivo === 'ventas' ? 'PURCHASE' : 'LEAD') });
    } else {
        inp.optimization_goal = 'CONVERSATIONS';
        inp.promoted_object = JSON.stringify({ page_id: meta?.pagina?.id });
    }
    if (c.nivel !== 'campana') inp.daily_budget = Math.round((+c.presupuesto || 0) * 100);
    return inp;
}

export function pedidoAnuncio(c, ad, kw, conjuntoMetaId, video, meta, salasDoc, cuenta, otras = []) {
    const web = esWeb(c);
    const vd = { video_id: video.id, message: textoConKeyword(c.adTexto, kw, otras), ...(video.foto ? { image_url: video.foto } : {}) };
    let tags = '';
    if (web) {
        const lk = linkWeb(c, kw, salasDoc, meta);
        tags = lk.tags;
        if (c.adTitulo) vd.title = c.adTitulo;
        vd.call_to_action = { type: c.adCta || (c.objetivo === 'leads' ? 'SIGN_UP' : 'LEARN_MORE'), value: { link: lk.link } };
    } else {
        vd.call_to_action = { type: CTA_MSJ[c.destino] || 'LEARN_MORE', value: { link: LINK_MSJ[c.destino] || LINK_MSJ.dm } };
        vd.page_welcome_message = conversacion(kw, meta);
    }
    const cr = { object_story_spec: { page_id: meta?.pagina?.id, instagram_user_id: meta?.ig?.id, video_data: vd } };
    if (web && tags) cr.url_tags = tags;
    if (web) cr.degrees_of_freedom_spec = { creative_features_spec: { enhance_cta: { enroll_status: 'OPT_OUT' } } };
    return { ad_account_id: cuenta, ad_set_id: conjuntoMetaId, ad_name: nombreAnuncio(ad), creative: JSON.stringify(cr) };
}
