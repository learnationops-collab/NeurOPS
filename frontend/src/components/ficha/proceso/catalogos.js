// Los catálogos del guion de discovery (artifact de Mario): objeciones con sus reframes, ayudas previas,
// especialidades, exámenes y las palabras clave del lector en vivo. Son datos: la lógica va en `lector.js`.

// Objeciones: cómo se reconocen (`re`, sobre el texto sin tildes) y el reframe que se trabaja, parte por parte.
export const OBJECIONES = {
  procrastinacion: { l: 'Procrastinación', re: /procrastin|pateando|patee|posterg|lo deje para|me cuesta arrancar|deje para despues|lo fui dejando|lo dejaba para|manana lo hago/, src: 'Guion · Reframes (patrón de decisiones)',
    parts: ['Hagamos un paréntesis con la procrastinación, porque funciona de una forma curiosa: te doy una herramienta, te parece buenísima, y lo primero que te dice la procrastinación es: lo hago mañana. Así que te lo pregunto ahora, antes de que pase: cuando te dé una herramienta y tengas ganas de dejarla para después, ¿qué puedo hacer yo para ayudarte a dar el paso?', '¿Estarías de acuerdo conmigo si te digo que la forma en que pensamos influye en las decisiones que tomamos, y que esas decisiones son las que terminan creando nuestra realidad?', '¿Cuánto tiempo más estás dispuesto a dejar que esa forma de decidir te siga frenando de [deseo o alegría]?'] },
  prioridad: { l: 'Prioridades', re: /prioridad|importancia|no le di importan|no era central|no me lo tome en serio|no le di bola|otras prioridades|no era lo principal/, src: 'Propuesta · a validar',
    parts: ['Cuando decís que no era prioridad, ¿qué era lo que estaba primero en ese momento?', 'Y hoy, ¿dónde queda entrar a [especialidad] en tu lista de prioridades?', 'Si sigue sin ser central, ¿qué pasa con [deseo o alegría]?'] },
  dinero: { l: 'Dinero', re: /\bcar[oa]s?\b|plata|dinero|no me alcanz|precio|econom|circunstanc|no tengo como pagar|no podia pagar|no puedo pagar/, src: 'Guion · Reframes (Dinero)',
    parts: ['Dejando de lado eso por un momento: si el tema económico no fuera una limitante, ¿es algo que realmente harías?', 'Entiendo. Y no te lo digo por nosotros: plata vas a necesitar siempre, para comer, para la luz, para todo. Y cuando algo es una necesidad, uno le busca la vuelta para cubrirla, ¿correcto?', 'Entonces, más que la plata, te pregunto por el obstáculo: si te viene frenando hace [tiempo], ¿vas a dejar que te frene [tiempo] más, o ya no estás dispuesto a que te siga frenando?'] },
  capaz: { l: 'No se ve capaz', re: /no se si puedo|no soy capaz|no me da la cabeza|plan b|no sirvo|no me veo|soy mal/, src: 'Guion · Deframes de miedo',
    parts: ['¿Creés que es posible que alguien consiga ese [puntaje]% y entre a [especialidad], o sentís que nadie puede?', 'No es que seas más o menos capaz: medicina es de las carreras más difíciles, y capacidad tenés, si no no estarías donde estás parado hoy.', 'Preguntate esto: si estudiaras con buenas herramientas, que te ayuden a retener lo que estudiás, ¿creés que sacarías más o menos puntaje en el examen?'] },
  tiempo: { l: 'Tiempo', re: /no tengo tiempo|no tenia tiempo|falta de tiempo|poco tiempo|no me da el tiempo|no me daban|horario|guardia|turno|otras cosas|pendiente|mucho trabajo|por el trabajo|trabajaba mucho/, src: 'Reframes · Síntoma o problema',
    parts: ['Pensalo un segundo: el hecho de que hoy no te den los horarios, ¿es el síntoma o el problema de raíz?', 'Si ya tuvieras las habilidades para entrar a [especialidad], ¿estarías hoy con este mismo problema de tiempo?', 'Ok, entonces nos dimos cuenta de que no tener tiempo es el síntoma, y que el problema de raíz es que todavía no tenés las habilidades para estudiar de otra forma, ¿correcto?', 'Entonces, ¿llegaste a ese punto en el que querés dejar de atender el síntoma y enfocarte en la raíz?'] },
  miedo: { l: 'Miedo o desconfianza', re: /miedo|estafa|desconf|no confio|inseguridad|certeza|me da cosa invertir/, src: 'Reframes · Incertidumbre',
    parts: ['La duda viene de la falta de certeza, y la certeza viene de la experiencia, como andar en bicicleta la primera vez. Esa experiencia no se gana pensándolo, se gana haciendo. ¿Tiene sentido?', '¿Qué sentís que te pone en mejor posición: seguir esperando sentirte seguro sin intentarlo, o dar ese primer paso para empezar a ganar experiencia?'] },
  noFunciono: { l: 'Ya probó y no funcionó', re: /no funcion|no me funcion|no me sirvi|no sirvio|no me result|no cambi|igual que antes|perdi plata|no vi resultado/, src: 'Propuesta · basada en el avatar',
    parts: ['Lo que probaste, ¿te cambió qué estudiar o cómo estudiar?', 'Si cambiaste el material pero seguiste estudiando de la misma forma, ¿qué resultado esperarías la próxima vez?'] },
  tercero: { l: 'Decide un tercero', re: /consultar(lo)? con|hablarlo con|lo tengo que hablar|preguntarle a mi|decide mi|depende de mi (pareja|espos|famil|papa|mama)|mis padres (no|me)/, src: 'Protocolo de objeciones · Rama E',
    parts: ['Dejando de lado lo que opine [tercero]: si dependiera solo de vos, ¿esto lo arrancarías hoy?'] },
};
export const CLAVES_OBJECION = Object.keys(OBJECIONES);

// Las respuestas cerradas de algunas partes del reframe: `g` guía (sigue), `q` repregunta, `c` decile y marcá si entró.
const sn = (si, no, ls = 'Sí', ln = 'No') => [{ v: 'Y', label: ls, q: si }, { v: 'N', label: ln, q: no }];
export const RESPUESTAS_REFRAME = {
  procrastinacion_1: sn('¿Por qué lo decís? ¿Dónde lo ves en vos?', '¿Cómo lo ves vos, entonces?'),
  dinero_0: sn('¿Por qué? ¿Qué es lo que te mueve a hacerlo?', 'Ok, entonces no es la plata. ¿Qué es lo que realmente te frena?'),
  dinero_2: [{ v: 'ok', label: 'Ya no está dispuesto', g: 'Entró: seguí con la siguiente etapa.' }, { v: 'fr', label: 'Lo va a seguir dejando', q: '¿Qué tendría que pasar para que deje de frenarte?' }],
  capaz_0: sn('¿Y qué sentís que tiene esa persona que hoy te falta a vos?', '¿Qué te hace pensar que nadie puede?', 'Es posible', 'Nadie puede'),
  capaz_2: [{ v: 'mas', label: 'Más puntaje', g: 'Entró: seguí con la siguiente.' }, { v: 'igual', label: 'Igual o menos', q: '¿Qué te hace pensar que no cambiaría?' }],
  tiempo_0: [{ v: 'sint', label: 'Síntoma', g: 'Perfecto: pasá a la siguiente.' }, { v: 'raiz', label: 'Problema de raíz', c: 'Ok. ¿Y si te dijera que es diferente? ¿Estarías dispuesto a escuchar una perspectiva un poco contraintuitiva?' }],
  tiempo_1: sn('¿Por qué lo ves así?', '¿Por qué no? ¿Qué cambiaría?', 'Sí, igual', 'No'),
  tiempo_2: [{ v: 'Y', label: 'Sí, correcto', g: 'Entró: pasá a la última, si quiere atacar la raíz.' }, { v: 'N', label: 'No', q: '¿Cómo lo ves vos? ¿Cuál sería la raíz, entonces?' }],
  tiempo_3: sn('¿Por qué? ¿Qué te hizo llegar a ese punto?', 'Ok. ¿Qué tendría que pasar para que llegues a ese punto?'),
  miedo_1: [{ v: 'paso', label: 'Dar el primer paso', q: '¿Por qué lo ves así?' }, { v: 'esp', label: 'Seguir esperando', q: '¿Y hasta cuándo? ¿Qué tendría que pasar para que te sientas seguro?' }],
  noFunciono_0: [{ v: 'que', label: 'Qué estudiar', g: 'Pasá a la siguiente: cambió el material, no la forma de estudiar.' }, { v: 'como', label: 'Cómo estudiar', q: '¿Y qué cambió en tu forma de estudiar? ¿Qué resultado te dio?' }],
  tercero_0: sn('¿Por qué? ¿Qué te hace querer arrancar?', 'Ok, entonces no es [tercero]. ¿Qué es lo que te frena a vos?'),
};

// Cómo se nombra cada objeción dentro de una frase («romper con la procrastinación») y en «qué cambió».
export const OBJ_EN_FRASE = { tiempo: 'el tiempo', procrastinacion: 'la procrastinación', prioridad: 'las prioridades', dinero: 'la plata', capaz: 'la duda de si vas a poder', miedo: 'la desconfianza', noFunciono: 'lo que no te funcionó', tercero: 'lo que opinen otros' };
export const OBJ_EN_CAMBIO = { tiempo: 'la falta de tiempo', procrastinacion: 'la procrastinación', prioridad: 'otras prioridades', dinero: 'la plata', capaz: 'la duda de si vas a poder', miedo: 'el miedo', noFunciono: 'lo que no te funcionó antes', tercero: 'la opinión de otros' };

// Lo que ya probó: rótulo del chip y cómo se nombra en una frase.
export const AYUDAS = [['Academia', 'la academia'], ['Curso online', 'el curso online'], ['Banco de preguntas', 'el banco de preguntas'], ['Anki o flashcards', 'Anki'], ['Grupo de estudio', 'el grupo de estudio'], ['Mentor o tutor', 'el mentor o el tutor'], ['Psicólogo o coach', 'el psicólogo o el coach'], ['Material o libros', 'el material'], ['Por su cuenta', 'lo que hiciste por tu cuenta'], ['Otro', '']];
export const AYUDA_RE = [['Academia', /academia|\bcto\b|\bamir\b|villamedic|preparatoria|qx medic/], ['Curso online', /\bcursos?\b/], ['Banco de preguntas', /qbank|q-bank|banco de preguntas|banque/], ['Anki o flashcards', /anki|flashcard|tarjetas/], ['Grupo de estudio', /grupo de estudio/], ['Mentor o tutor', /mentor|tutor/], ['Psicólogo o coach', /psicolog|coach|terapeuta/], ['Material o libros', /\bmaterial|\blibros?\b|apuntes|\bguias?\b/]];

export const ESPECIALIDADES = ['Medicina Interna', 'Pediatría', 'Ginecología y Obstetricia', 'Cirugía General', 'Cardiología', 'Dermatología', 'Anestesiología', 'Traumatología y Ortopedia', 'Psiquiatría', 'Neurología', 'Neurocirugía', 'Oftalmología', 'Otorrinolaringología', 'Urología', 'Diagnóstico por Imágenes', 'Medicina Familiar', 'Medicina de Emergencias', 'Medicina Intensiva', 'Oncología', 'Hematología', 'Gastroenterología', 'Endocrinología', 'Nefrología', 'Neumología', 'Infectología', 'Reumatología', 'Anatomía Patológica', 'Medicina Física y Rehabilitación', 'Genética Médica', 'Medicina del Trabajo', 'Cirugía Plástica', 'Cirugía Cardiovascular', 'Cirugía Pediátrica', 'Neonatología', 'Geriatría', 'Medicina Nuclear', 'Radioterapia', 'Salud Pública'];

// Exámenes con su mes (para proponer la fecha) y el país (para la bandera de «Lo central»).
export const EXAMENES = ['ENARM México', 'ENARM Perú', 'MIR', 'EUNACOM', 'USMLE', 'Otro'];
export const FECHA_EXAMEN = { 'ENARM México': { m: 9, lab: 'septiembre' }, 'ENARM Perú': { m: 7, lab: 'julio', pre: 'alrededor de ' }, MIR: { m: 1, lab: 'enero', pre: 'a fines de ' } };
export const PAIS_EXAMEN = { 'ENARM México': '🇲🇽 México', 'ENARM Perú': '🇵🇪 Perú', MIR: '🇪🇸 España', EUNACOM: '🇨🇱 Chile', USMLE: '🇺🇸 Estados Unidos' };
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** El examen de Work («enarm», «ENARM 2027», «Step 1») llevado a uno del guion, o '' si no se reconoce. */
export function examenDelGuion(texto) {
  const t = String(texto || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  if (!t) return '';
  if (/enarm|residencias? medicas/.test(t)) return /peru|conareme|residentado/.test(t) ? 'ENARM Perú' : 'ENARM México';
  if (/residentado|conareme|peru/.test(t)) return 'ENARM Perú';
  if (/\bmir\b/.test(t)) return 'MIR';
  if (/eunacom/.test(t)) return 'EUNACOM';
  if (/usmle|step ?[123]/.test(t)) return 'USMLE';
  return 'Otro';
}

// Palabras clave del lector en vivo: qué tipo de nota es, en qué etapa sirve (`e`) y qué repreguntar.
// Una pregunta con «!» adelante trabaja la objeción (`ob`).
export const PALABRAS_CLAVE = [
  { id: 'ret', t: 'problema', l: 'Retención', p: 'la retención', re: /retenc|retener|reteng|no me acuerdo|se me olvid|me olvid|olvido|memoriz/, e: 4, qs: ['¿Cómo te das cuenta de que no estás reteniendo? ¿En qué momento lo notás?', 'Cuando repasás un tema que ya estudiaste, ¿cuánto te acordás?', '¿Qué hacés hoy para fijar lo que estudiás?'] },
  { id: 'proc', ob: 'procrastinacion', t: 'problema', l: 'Procrastinación', p: 'la procrastinación', re: /procrastin|posterg|dejo para (despues|manana)|me cuesta arrancar|no arranco/, e: 4, qs: ['!¿Qué te dice la cabeza justo antes de postergar?', 'Cuando procrastinás, ¿qué estás haciendo en lugar de estudiar?', '¿En qué momento del día te pasa más?'] },
  { id: 'conc', t: 'problema', l: 'Concentración', p: 'la concentración', re: /concentr|me distraigo|distraccion|celular|pierdo el foco|no me enfoco/, e: 4, qs: ['¿Cuánto tiempo seguido podés estudiar antes de perder el foco?', '¿Qué es lo que más te distrae?'] },
  { id: 'tiem', ob: 'tiempo', t: 'problema', l: 'Tiempo y organización', p: 'el tiempo y la organización', re: /no tengo tiempo|falta de tiempo|poco tiempo|no me alcanza el tiempo|guardias?\b|organiz|cronograma|planific/, e: 4, qs: ['!¿Cuántas horas reales le podés dedicar por día hoy?', '¿Cómo repartís la semana entre trabajo y estudio?'] },
  { id: 'casos', t: 'problema', l: 'Casos clínicos', p: 'los casos clínicos', re: /casos? clinic|analizar|razonamiento|preguntas largas/, e: 4, qs: ['Cuando te toca un caso clínico largo, ¿dónde sentís que se te traba?', '¿Te pasa más por no saber el tema o por cómo está planteada la pregunta?'] },
  { id: 'pas', t: 'problema', l: 'Estudio pasivo', p: 'estudiar resumiendo o releyendo', re: /resumen|resumir|subray|releer|leer y leer|solo leo/, e: 4, qs: ['Cuando terminás de resumir o releer, ¿cuánto te queda una semana después?', '¿Cuánto de tu tiempo se va en resumir comparado con hacer preguntas?'] },
  { id: 'ans', t: 'dolor', l: 'Ansiedad o nervios', re: /ansied|nervio|bloque[oa]|me paraliz|estres|me pongo mal/, e: 9, qs: ['¿Cómo te afecta eso el día del examen?', '¿Desde cuándo te pasa?'] },
  { id: 'cans', t: 'dolor', l: 'Cansancio', re: /cansad|agotad|burn ?out|quemad|sin energia|no doy mas|no puedo mas/, e: 9, qs: ['¿Cuánto tiempo más podrías sostener este ritmo?', '¿Cómo se nota ese cansancio en tu día?'] },
  { id: 'frus', t: 'dolor', l: 'Frustración', re: /frustr|verguenz|fracas|decepcion|me siento mal|bronca/, e: 6, qs: ['¿Qué es lo que más te frustra de todo esto?', '¿Cuándo fue la última vez que lo sentiste fuerte?'] },
  { id: 'mied', ob: 'miedo', t: 'dolor', l: 'Miedo', re: /miedo|temor|panico|me asusta/, e: 9, qs: ['!¿Qué es lo que más miedo te da que pase?', 'Si pasa eso, ¿qué cambia para vos?'] },
  { id: 'pres', t: 'dolor', l: 'Presión del entorno', re: /presion|me exigen|esperan de mi|me comparan/, e: 9, qs: ['¿Quién sentís que espera más de vos en esto?', '¿Cómo te cae esa expectativa?'] },
  { id: 'fam', t: 'alegria', l: 'Familia', re: /mi familia|mis hijos|mi hij[oa]|mis padres|mi mama|mi papa|mi pareja|mi espos[oa]|mi novi[oa]/, e: 8, qs: ['¿Cómo se lo vas a contar a tu familia cuando entres?', '¿Qué cambia para ellos cuando lo logres?'] },
  { id: 'orgu', t: 'alegria', l: 'Orgullo y logro', re: /orgull|mi sueno|sonado|siempre quise|lograrlo/, e: 8, qs: ['Cuando lo logres, ¿qué es lo primero que vas a hacer?', '¿Quién va a ser el primero en enterarse?'] },
  { id: 'esta', t: 'alegria', l: 'Estabilidad', re: /estabilidad|tranquilidad|independ|mejor sueldo|ganar mas|vivir mejor/, e: 8, qs: ['¿Qué cambiaría en tu día a día con esa estabilidad?', '¿Qué es lo primero que harías con eso?'] },
  { id: 'ayu', t: 'intento', l: 'Ayuda previa', re: /academia|\bmaterial|\blibros?\b|\bcursos?\b|anki|flashcard|tarjetas|grupo de estudio|mentor|tutor|banco de preguntas|qbank|q-bank|villamedic|\bamir\b|\bcto\b|preparatoria/, e: 5, qs: ['¿Qué te funcionó de eso y qué no?', '¿Qué sentís que le faltó para que te diera resultado?'] },
];

export const TIPO_NOTA = { dolor: 'Dolor', alegria: 'Alegría', problema: 'Problema', intento: 'Intento previo', objecion: 'Objeción', dato: 'Dato' };
export const COLOR_NOTA = { dolor: '#FF3FA4', alegria: '#2EE6C8', problema: '#7D8BFF', intento: '#5EC8FF', objecion: '#FFB547', dato: '#B07CFF', mueve: '#2EE6C8' };
