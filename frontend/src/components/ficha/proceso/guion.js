// El guion de discovery que el closer sigue DURANTE la llamada (pestaña Resultado › Proceso, ADR-W349).
//
// Es el contenido del artifact «Guion de Discovery» de Mario, que manda: bloques › etapas › piezas. Cada pieza
// tiene un tipo (`t`) y la vista la dibuja según él:
//   frase      lo que el closer dice o pregunta; se tilda al decirla. `clave`: dónde queda la respuesta
//              (sale de `CLAVES_RESPUESTA`); `din`: el texto se arma con lo que ya dijo (`frasesDinamicas.js`).
//   titulo     el rótulo de un grupo de frases · nota: una indicación para el closer.
//   casos      «Si pasa X, hacés Y»: cada fila es un caso con su Sí/No (o un selector si son excluyentes).
//   boton      frase con respuestas cerradas; cada una abre lo que sigue (`g` guía, `q` pregunta, `s` decile).
//   el resto   piezas propias (especialidad, puntaje, intentos, fecha, validación, capa, cuello, ayuda,
//              objeciones, sigue vigente, reframes, origen/motor): las dibuja `piezas/`.
//   sugs       dónde van las tarjetas «Profundizar lo que ya dijo» (sin ancla, arriba de la etapa).
// Los `[corchetes]` se llenan con lo que el lead ya dijo (`texto.js` › MAPA_HUECOS).

const s = (texto, extra = {}) => ({ t: 'frase', texto, ...extra });
const h = (texto) => ({ t: 'titulo', texto });
const n = (texto) => ({ t: 'nota', texto });
const casos = (columnas, filas) => ({ t: 'casos', columnas, filas });

export const GUION = [
  { bloque: 'Apertura', rotulo: 'Inicio', etapas: [
    { n: '0', titulo: 'Marco', piezas: [
      s('La idea de esta charla es hacer un diagnóstico, como una consulta: vemos qué está pasando con tu estudio y, a partir de ahí, posibles soluciones. Si vemos que realmente te podemos ayudar, ahí te explico cómo sería. ¿Dale?'),
      h('Autonomía'),
      { t: 'boton', id: 'auto', din: 'auto', texto: 'Y antes de arrancar, una cosa muy importante, por una cuestión ética: para tomar decisiones sobre tu preparación para el examen, ¿necesitás algún tipo de apoyo, ya sea emocional, logístico o económico, o es una decisión que tomás 100% por tu cuenta? Te lo pregunto para tenerlo claro.',
        opciones: [
          { v: 'solo', label: '100% por su cuenta', g: 'Perfecto: la decisión es suya. Seguís con el diagnóstico.' },
          { v: 'apoyo', label: 'Necesita apoyo', q: '¿De quién y de qué tipo? ¿Emocional, logístico o económico?', opcional: false },
        ] },
    ] },
  ] },
  { bloque: 'Dirección', rotulo: 'Bloque 1', etapas: [
    { n: '1', titulo: 'Objetivo tangible', piezas: [
      s('Inicialmente, ¿cuál es el objetivo? ¿A dónde estamos apuntando en este momento?'),
      casos(['Si', 'Hacés'], [['Respuesta vaga (<i>mejorar mi estudio</i>)', 'Entiendo, pero ¿es para entrar a la residencia o a dónde estás apuntando?']]),
    ] },
    { n: '2', titulo: 'Contexto', piezas: [
      { t: 'especialidad' },
      casos(['Si', 'Hacés'], [['Da un plan B (<i>y si no, me quedo en UCI</i>)', 'Ok, pero lo que realmente te mueve es [especialidad]. Si te planteás varias opciones, nunca vas al 100% a la primera: siempre queda un salvavidas.']]),
      { t: 'puntaje' },
      { t: 'puntajeActual' },
      { t: 'intentos' },
      h('Fecha, según el examen'),
      { t: 'fecha' },
      h('Trayectoria'),
      s('¿Hace cuánto sos médico general?'),
      casos(['Si', 'Hacés'], [['Está seco o desconfiado', '¿Dónde estás trabajando hoy?']]),
    ] },
    { n: '3', titulo: 'Objetivo emocional', piezas: [
      h('Frase 1 · Competencia'),
      s('Algo clave de estos exámenes es que son una competencia constante, siempre estás compitiendo con otros médicos por la misma plaza.'),
      h('Frase 2 · Motivo'),
      s('Y lo que hace que una herramienta funcione mucho más es tener muy claro por qué querés dar el salto, porque eso hace que te esfuerces un poquito más que el resto.'),
      h('Frase 3 · Validación'),
      { t: 'validacion' },
      h('Pregunta'),
      s('Entonces, teniendo en cuenta que ya llevás [años de médico] como médico general, más allá de lo vocacional, a nivel personal: ¿qué te daría una especialidad que medicina general hoy no te da?'),
      casos(['Si', 'Hacés'], [
        ['<i>Nunca lo pensé</i> / <i>No sé</i>', 'Acá no tenés que darme la respuesta perfecta, decime lo que te salga. Prefiero la honestidad, porque a partir de ahí se trabaja.'],
        ['Sigue sin saber', '¿Qué es lo que más disfrutás de tu día a día como médico general? · ¿Y si pudieras cambiar algo de tu situación actual, qué sería?'],
        ['Sigue genérica aunque bajaste capas', '¿Va más por el tiempo, por lo económico, por el reconocimiento?'],
      ]),
      h('Bajar capas'),
      { t: 'capa' },
      h('Aclarar · si es abstracto'),
      s('Cuando decís que [sus palabras], ¿a qué te referís? ¿Qué sentís que falta?'),
      h('Concretar · si nombra un concepto'),
      s('¿Cómo sería eso? ¿Me das un ejemplo de cómo se vería en tu día a día?'),
      h('Origen · si rechaza su situación actual'),
      { t: 'dinamica', id: 'org' },
      h('Motor · cuando ya tenés la escena'),
      { t: 'dinamica', id: 'mot' },
      h('Cerrar la capa'),
      s('Te agradezco que lo compartas, es clave. Y esto que me decís de [sus palabras], ¿hace cuánto lo venís sintiendo realmente?'),
      s('Y venir arrastrando eso hace [tiempo], ¿cómo te hace sentir?'),
    ] },
  ] },
  { bloque: 'Barreras', rotulo: 'Bloque 2', etapas: [
    { n: '4', titulo: 'Problemas', piezas: [
      h('Pregunta 1 · Método'),
      s('Metiéndonos un poquito más en el estudio: ¿cómo venís estudiando y preparándote para intentar aprobar el examen?'),
      casos(['Si', 'Hacés'], [
        ['Responde vago (<i>estudio los temas, repaso</i>)', '¿Y cómo es eso? Cuando te sentás a estudiar un tema, ¿qué hacés? Paso uno, paso dos, paso tres.'],
        ['Cuenta lo que hizo en cada intento', 'Ya tenés la etapa 5: no la repetís después'],
      ]),
      h('Pregunta 2 · Complemento'),
      s('Y aparte de eso, ¿hacés algo más dentro de tu plan de estudio?'),
      { t: 'sugs' },
      h('Pregunta 3 · Cuello de botella'),
      { t: 'cuello' },
      casos(['Si', 'Hacés'], [['No identifica problemas', '¿Va más por retención, por postergar, por organizarte?']]),
      h('Frase · Confirmación'),
      s('Entonces sentís que tu principal cuello de botella está en [problema].'),
      h('Pregunta 4 · Segundo problema'),
      s('Y aparte de eso, ¿algo más que hayas ubicado?', { id: 'e4_segundo' }),
      h('Pregunta 5 · Hace cuánto'),
      s('¿Hace cuánto venís viviendo estos problemas?'),
    ] },
    { n: '5', titulo: 'Intentos pasados', piezas: [
      h('Pregunta 1 · Ayuda previa'),
      { t: 'ayuda' },
      { t: 'sugs' },
      { t: 'objeciones' },
      { t: 'objFlujo', piezas: [
        h('Debilitar la objeción · Paso 1 · Aclarar'),
        s('[Objeción], ¿en qué aspecto? ¿A qué te referís?', { din: 'aclarar' }),
        h('Debilitar la objeción · Paso 2 · ¿Sigue vigente?'),
        { t: 'sigueVigente' },
        h('Debilitar la objeción · Paso 3 · Reframe'),
        { t: 'reframes' },
      ] },
    ] },
    { n: '6', titulo: 'Conciencia', piezas: [
      h('Pregunta 1 · Tiempo'),
      n('Primero separás el problema de la decisión de solucionarlo. Una frase por vez:'),
      s('Me dijiste que venís con esto hace [tiempo con el problema], ¿no?', { din: 'q0' }),
      s('Te cuento algo que me pasó. En casa el filtro de agua venía fallando hace como un año, y yo lo dejaba ahí porque la verdad no me molestaba. Pero hace un mes vino mi novia y me dijo que había que cambiarlo, que no podía ser.'),
      s('Entonces el problema venía hace un año, pero la intención de solucionarlo viene hace un mes. Ya veremos si lo soluciono o no, pero la intención arrancó ahí. Un problema recién se vuelve real cuando decidís solucionarlo, ¿me explico?'),
      n('Es una historia en primera persona: adaptala a algo tuyo si podés.'),
      s('¿Desde hace cuánto venís intentando solucionarlo?', { din: 'q1' }),
      n('Diga lo que diga, le das peso al tiempo:'),
      s('Uf, [tiempo intentando]. Es un montón de tiempo.'),
      h('Pregunta 2 · Cambio'),
      s('No quiero asumir, pero me imagino que si estás acá es porque te diste cuenta de que [lo que venís haciendo / no hacer nada y seguir con la objeción] no te va a llevar a [objetivo tangible], y que hay que hacer cambios, ¿no?', { din: 'q2' }),
      n('Cuando acepta el cambio:'),
      s('Quiero que entiendas algo. No es que seas más o menos capaz: medicina es de las carreras más difíciles, y capacidad tenés, si no no estarías donde estás parado hoy.', { din: 'q3' }),
      s('Preguntate esto: si estudiaras con buenas herramientas, que te ayuden a [metas que marcó], ¿creés que sacarías más o menos puntaje en el examen? …', { din: 'q4' }),
      s('Entonces no se trata de que seas bueno o malo, sino de que las herramientas que venís usando no son las más eficientes. Y eso se soluciona.', { din: 'q5' }),
    ] },
  ] },
  { bloque: 'Movimiento a la acción', rotulo: 'Bloque 3', etapas: [
    { n: '7', titulo: 'Urgencia y compromiso', piezas: [
      h('Pregunta 1 · Pregunta personal'),
      s('[Nombre], ¿te puedo hacer una pregunta más personal?'),
      n('Pausa de 3 segundos, como si te costara hacerla. Después elegís una de las dos:'),
      casos(['Si en la etapa 3', 'Buscás', 'Preguntás'], [
        ['No se abrió', 'Profundidad: ¿por qué importa?', 'Además de lo que ya me mencionaste de [lo que dijo], ¿qué es lo que hace esto realmente tan importante para vos a día de hoy? Van [tiempo intentando] y no te venís rindiendo. Entonces, realmente, ¿qué es lo que te mueve?'],
        ['Se abrió', 'Urgencia: ¿por qué ahora?', { texto: '¿Por qué ahora? ¿Qué pasó el último tiempo que dijiste: ahora sí tengo que solucionar esto?', din: 'u1' }],
      ]),
      h('Pregunta 2 · Compromiso'),
      s('Bien, [Nombre]. Te hago una pregunta y quiero que seas honesto. Si la respuesta es no, no pasa nada.\n\n¿Realmente sentís que estás en un punto de compromiso para romper [objeción] y lograr [lo que te dijo que es importante]? Y no hablo de nosotros, hablo de vos. ¿O todavía no estás en ese punto?', { din: 'c1' }),
      casos(['Si', 'Hacés'], [
        ['Sí corto', '¿Por qué tan seguro?'],
        ['Sí con convicción', 'Le das urgencia: ¿Y por qué ahora y no mañana, o en unos meses?'],
      ]),
    ] },
    { n: '8', titulo: 'Placer futuro', piezas: [
      h('Profundización 1 · El resultado'),
      s('Hagamos un ejercicio que siento que te va a ayudar mucho con esto. ¿Dale?', { din: 'p0' }),
      s('Suponete que decidís hacer los cambios y arrancamos a trabajar. Cuando con el equipo implementemos los cambios y te llevemos a que el año que viene [deseo o alegría], y entres a [especialidad], ¿cómo se va a sentir eso?', { din: 'p1' }),
      h('Profundización 2 · Lo que realmente le importa'),
      s('¿Y sabés qué es lo más importante? Que sé que no lo hacés solamente por entrar a la residencia, sino por [objetivo emocional, en sus palabras], ¿cierto?'),
      s('Llegar a ese punto, que es lo que realmente te importa, ¿qué significaría para vos?'),
      h('Profundización 3 · Cómo se ve'),
      casos(['Si lo que más le pesó fue', 'Preguntás'], [
        ['Individual', { texto: 'Falta mucho, lo sé. Pero suponete que te mirás al espejo y ves a ese [Nombre] que [lo de la profundización 2]. ¿Qué pensarías de ese [Nombre]?', din: 'p3a' }],
        ['Para otros', { texto: '¿Qué pensaría [persona] de ese [Nombre]?', din: 'p3b' }],
      ]),
    ] },
    { n: '9', titulo: 'Consecuencia', piezas: [
      h('Paso 1 · Check de realidad'),
      s('Bien, [Nombre]. Ahí es donde te querés ver. Ahora, estamos de acuerdo en que todavía no estamos ahí, ¿cierto?'),
      h('Paso 2 · Dónde no te querés ver'),
      s('Ahí es donde te querés ver, y eso es gasolina. Pero también es muy importante que tengas claro dónde no te querés ver, cuál es el escenario que no querés que pase, porque eso también te va a motivar a cambiar. Entonces te lo pregunto desde ahí.'),
      h('Paso 3 · La pregunta'),
      s('¿Qué pasa si [objeción] te sigue ganando la partida, no hacés un cambio y te quedás dos o tres años más [lo que más le pesa], sin llegar a [lo de placer futuro]?', { din: 'c3' }),
      n('El sujeto es la objeción, no la persona. Y el peso va en lo que más le pesa (sentirse poco valorado, depender de otros), no en el estudio.'),
      h('Paso 4 · Profundizar'),
      s('No quiero exponerte con esto, pero ¿en qué posición te pone eso?'),
      s('¿Cómo te haría sentir?'),
      s('¿Cómo te haría sentir mirar para atrás y ver que pudiste hacer un cambio y seguís en la misma situación?'),
    ] },
    { n: '10', titulo: 'Coraje', piezas: [
      n('Buscás que la persona diga con energía que quiere cambiar (es momento, soy yo). Las preguntas van a compromiso y responsabilidad, y cada una usa una palabra distinta. Nunca respondas por ella.'),
      h('Pregunta 1 · Disposición'),
      { t: 'boton', id: 'disp', texto: 'Ok, [Nombre], entiendo que no te querés ver ahí. Ahora, ¿vas a dejar que eso pase, o realmente estás para hacer un cambio?',
        opciones: [
          { v: 'si', label: 'Está para el cambio', q: '¿Qué te da esa seguridad de que es ahora?', opcional: true },
          { v: 'no', label: 'No está dispuesto', q: '¿Por qué no?', opcional: true },
        ] },
      h('Pregunta 2 · Responsabilidad'),
      { t: 'boton', id: 'resp', din: 'resp', texto: 'Claro, porque al final, ¿quién es el único responsable de romper [objeción] y llegar a [lo de placer futuro]?',
        opciones: [
          { v: 'yo', label: 'Dice «yo» con convicción', s: 'Claro, porque ¿cuál es la otra opción? Seguir igual que hoy. Y se nota que no querés eso.' },
          { v: 'dud', label: 'Duda o nombra a otro', q: '¿Qué te dijo?', opcional: true },
        ] },
      h('Pregunta 3 · Decisiones'),
      s('¿Y qué decisiones sentís que tenés que empezar a tomar a partir de ahora?'),
      h('Transición · Luz verde'),
      s('De mi parte, la luz está más que verde. Te explico el porqué de esta charla: los planes que armamos son personalizados y, por buenos que sean, nunca funcionan si el médico no está comprometido. Y comprometido no es meterle 10 horas por día. Es dejar de hacer lo que te hace mal, empezar a hacer algo nuevo y hacer lo que hay que hacer.'),
      s('¿Te parece si te explico cómo funciona todo y vemos si es lo que realmente estás buscando?'),
    ] },
  ] },
];

// Las frases que guardan respuesta: un pedazo del texto → la clave. Las que coinciden con un [hueco] lo llenan solas.
export const CLAVES_RESPUESTA = [
  ['¿Cómo te haría sentir mirar para atrás', 'c_atras'], ['¿Cómo te haría sentir?', 'c_sentir'],
  ['¿en qué aspecto?', 'ob_aspecto'], ['¿Hace cuánto venís viviendo estos problemas', 'tiempo_prob'],
  ['¿Desde hace cuánto venís intentando solucionarlo', 'tiempo_sol'], ['Inicialmente, ¿cuál es el objetivo', 'objetivo'],
  ['¿Hace cuánto sos médico general', 'graduado'], ['más allá de lo vocacional', 'emocional'],
  ['Cuando decís que [sus palabras]', 'a_aclarar'], ['¿Cómo sería eso?', 'a_concretar'],
  ['Te agradezco que lo compartas', 'tiempo'], ['Y venir arrastrando eso', 'a_sentir'],
  ['Metiéndonos un poquito más', 'metodo'], ['Y aparte de eso, ¿hacés algo más', 'a_complemento'],
  ['Y aparte de eso, ¿algo más que hayas ubicado', 'problema2'], ['Te hago una pregunta y quiero que seas honesto', 'a_compromiso'],
  ['Suponete que decidís hacer los cambios', 'placer'], ['Llegar a ese punto, que es lo que realmente te importa', 'a_significa'],
  ['¿Qué pasa si [objeción] te sigue', 'a_consecuencia'], ['No quiero exponerte con esto', 'pesa'],
  ['¿Y qué decisiones sentís', 'decisiones'],
];

const claveDe = (texto) => CLAVES_RESPUESTA.find(([m]) => texto.includes(m))?.[1] || null;

// Un id estable por frase (`e3_2`: la tercera frase de la etapa 3): con él se guarda si se dijo.
GUION.forEach((b) => b.etapas.forEach((e) => {
  let k = 0;
  const marcar = (piezas) => piezas.forEach((p) => {
    if (p.t === 'frase') {
      p.id = p.id || `e${e.n}_${k}`;
      k += 1;
      p.clave = p.clave === undefined ? claveDe(p.texto) : p.clave;
    }
    if (p.piezas) marcar(p.piezas);
  });
  marcar(e.piezas);
}));

export const ETAPAS = GUION.flatMap((b) => b.etapas.map((e) => ({ ...e, bloque: b.bloque, rotulo: b.rotulo })));
export const TITULO_ETAPA = Object.fromEntries(ETAPAS.map((e) => [e.n, e.titulo]));
export const etapaDe = (n) => ETAPAS.find((e) => e.n === String(n)) || null;

// Dónde vive cada respuesta: la etapa y la pregunta (para el lector y para Learnito).
export const DONDE_CLAVE = (() => {
  const mapa = {};
  ETAPAS.forEach((e) => {
    const recorrer = (piezas) => piezas.forEach((p) => {
      if (p.t === 'frase' && p.clave && !mapa[p.clave]) mapa[p.clave] = { etapa: e.n, pregunta: p.texto };
      if (p.piezas) recorrer(p.piezas);
    });
    recorrer(e.piezas);
  });
  Object.assign(mapa, {
    especialidad: { etapa: '2', pregunta: '¿A qué especialidad?' },
    esp_porque: { etapa: '2', pregunta: '¿Por qué esa y no las otras?' },
    validacion: { etapa: '3', pregunta: 'Validación' },
    problema: { etapa: '4', pregunta: '¿Cuáles son tus principales cuellos de botella?' },
    a_origen: { etapa: '3', pregunta: '¿Cómo llegaste a la conclusión…?' },
    a_motor: { etapa: '3', pregunta: '¿Qué es lo que te mueve a buscar eso?' },
    ayuda_falta: { etapa: '5', pregunta: '¿Qué sentís que le faltó?' },
    ayuda_freno: { etapa: '5', pregunta: '¿Qué te frenó de buscarla antes?' },
    ayuda_cambio: { etapa: '5', pregunta: '¿Y qué cambió ahora?' },
    sv_cambio: { etapa: '5', pregunta: '¿Y qué cambió?' },
    sv_ext: { etapa: '5', pregunta: '¿Qué cambió en vos?' },
    int_wgen: { etapa: '2', pregunta: '¿Por qué no pasó, en general?' },
  });
  return mapa;
})();
