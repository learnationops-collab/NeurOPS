# Flujo de Trabajo del Agente

Para cada tarea o requerimiento en este proyecto, el agente DEBE seguir estrictamente esta secuencia paso a paso:

1. **Revisión Integral Inicial**
   Revisa a fondo cómo funciona el proyecto desde la raíz antes de ejecutar cambios. Comprende las interacciones del código y herramientas (ej. simulación de usuarios, arquitecturas del backend, enrutamientos del frontend que modifiquen la ejecución de los componentes).
   **Entender la intención de fondo.** Antes de proponer, ten claro para qué quiere el usuario lo que pide, no solo qué pide. Si no está claro, pregúntalo o di cómo lo entendiste.
   **No repetir trabajo.** Antes de diseñar o construir, busca si ya existe: `docs/MODELO/`, `docs/DECISIONS.md`, el código en `origin/main`, `docs/mockups/`, y las ramas, worktrees y cambios sin subir de otras sesiones. Si ya hay algo, dilo y construye solo lo que falta, reusando lo que está.
   **Preguntar qué se va a construir.** Si el pedido admite más de una solución, haz una sola ronda de preguntas antes del mockup o del código: pocas, juntas y cada una con tu recomendación (para quién es, qué tiene que poder hacer, qué queda afuera). Lo que se responde leyendo el código o los datos no se pregunta, y los detalles evidentes los decides tú.
   **Medir antes de afirmar.** Un problema o una cifra se dice con el dato a la vista; antes de contar, confirma de qué tabla y columna sale.
   **Resolver el problema completo.** Antes de arreglar algo, busca en qué otros lugares pasa lo mismo y propónlo todo junto, en vez de esperar a que el usuario lo pida pantalla por pantalla.

2. **Implementación y Asistencia**
   Ejecuta los cambios que el usuario solicita y ayúdale a solucionar los problemas que surjan en el proceso. Modifica los archivos necesarios respetando los estándares del proyecto.
   **«Dale» es hasta el final.** Construir, publicar, mirar cómo quedó y contarlo, sin frenar en el medio salvo que cambie el alcance.
   **Con algo en vivo, primero se sale del paso.** Se usa lo que haya que sirva; la solución prolija viene después.
   **Lo que funciona o ya se hizo no se vuelve a tocar.** Si el usuario dice que algo está bien o ya se hizo, se sigue con lo próximo sin insistir.
   **Un cambio no saca algo que ya estaba.** Antes de publicar, compara el antes y el después de lo que tocaste.
   **Contar los cambios en simple.** Qué cambia para quien lo usa, qué riesgo tiene y qué no se pudo probar.
   **Un plan por fases se cuenta en una línea por fase.** Qué va a poder hacer la gente al terminar cada una y, al cerrar una, cuál sigue.
   **Desarrollo rápido, sin tests.** El agente no escribe ni corre tests. Recién cuando no queda ningún pendiente, puede proponerlos (como propuesta, sin escribirlos); se hacen solo si el usuario dice que sí.
   **Todo se ejecuta en el servidor, nunca en la PC del usuario.** Pruebas, scripts, backfills y migraciones corren en el servidor donde está desplegado el código (`railway ssh --service <servicio> -- ...`), no en local: no se levanta la app, ni Python, ni bases SQLite en la PC del usuario. Si el cambio es de riesgo alto (abajo), se recomienda probarlo antes en el servidor de prueba (proyecto «Servidor de pruebas» (antes `successful-curiosity`), servicio "Servidor de prueba", rama `develop`), pero es una recomendación, no un paso obligatorio.

   **Riesgo alto: explícito, con copia, reversible y observado.** Es de riesgo alto lo que toca el esquema o los datos de producción, pagos, ventas o accesos, o una parte de la que depende el resto.
   a. **Se hace explícito.** Antes de ejecutar, di que es de riesgo alto, qué puede salir mal y a quién afecta. Si el riesgo aparece a mitad de camino, frena y dilo.
   b. **Si afecta datos, primero una copia de seguridad de la base** (`pg_dump`, el de Operaciones › Datos), completa y guardada en la [carpeta privada de Drive](https://drive.google.com/drive/folders/1j_cAXFKnQu2UOZQBfrHerOKNmXx6Kme6), con proyecto, fecha y motivo en el nombre. No queda en el contenedor (se reemplaza en cada deploy) ni en la PC, y la carpeta no se comparte con nadie más: lleva datos personales. Si lleva migración, la copia va antes del push.
   c. **Registro de reversibilidad**, en el ADR o, si no lleva, en la bitácora: qué cambió, dónde está la copia, los pasos para volver atrás y qué ya no se puede deshacer. Volver el código no deshace una migración.
   d. **Si afecta a clientes, se observa un tiempo.** Antes de publicar se define qué se mira (errores, uso, ventas, reportes) y hasta cuándo; no se da por cerrado hasta que pasa ese plazo y se le cuenta al usuario cómo salió.

   **Permisos.** Un permiso vale para la tarea completa: cubre los pasos del mismo tipo que hagan falta para terminarla, sin volver a pedirlo en cada uno. Se pregunta de nuevo si cambia el alcance: borrar datos, escribir datos de producción que no se habían hablado, o mandarle a alguien algo que el usuario no pidió. Si el usuario limita un permiso («solo este comando»), vale ese límite.

   **Lo que depende de otra persona.** Se le manda lo que tiene que hacer y se cierra de nuestro lado; esa persona avisa cuando se puede seguir. Lo que cambia la forma de trabajar de alguien se deja listo y apagado, y se prende junto con su guía.

   **Pendientes.** Lo que se pueda resolver en el momento (un error encontrado, una prueba rota, un detalle) se resuelve en el momento: no se deja anotado. Lo que quede abierto de verdad (una decisión del usuario, algo con fecha) se le dice al usuario al cerrar la tarea, y se anota en Leadership solo si él lo pide. No va a `docs/pendientes_santi.md`, que es la lista de otra persona y no recibe lo que hacemos en estas sesiones.

3. **Publicar, Mirar y Contar**
   Al terminar, publica el cambio (con la bitácora, paso 4), mira cómo quedó en el servidor y cuéntaselo al usuario, sin pedir confirmación en el medio. Se pregunta antes solo para borrar datos, escribir en producción algo que no se habló o mandarle algo a alguien.

4. **Actualización de Bitácora y Push**
   Al subir los cambios al repositorio remoto:
   a. Ingresa al directorio `docs/bitacora/` y abre o crea el archivo correspondiente al mes y año actual (ej: `abril_2026.md`).
   b. Registra con fecha exacta una lista de los cambios subidos.
   c. Realiza un último commit incluyendo el archivo de la bitácora recién modificado.
   d. Finalmente, ejecuta `git push` para sincronizar todo en el repositorio remoto.

5. **Cazar Reglas y Mejorar las Skills**
   Cada tarea deja algo aprendido. Al cerrarla, revisa qué corrigió, repitió o aprobó el usuario. Si de ahí sale una regla que sirve para otras tareas, propónsela en el chat: corta, con el caso del que sale, y cambiando una existente antes que sumar otra. Si no salió nada, no digas nada. Se edita y se sube recién cuando la aprueba.
   **La skill se usa y se mejora.** Antes de un trabajo que tiene skill, léela y síguela. Si el usuario corrige algo de ese trabajo, o un paso falló o faltó, la corrección entra en la skill en la misma tarea y se lo cuentas en una línea; no hace falta otra aprobación, porque la corrección ya la dio él. Lo que concluyes tú, sin que él lo haya dicho, se propone. Corrige el paso que ya está antes que agregar otro, y saca lo que dejó de servir.
   **Regla o skill.** Es regla si vale en casi todas las tareas y entra en una o dos frases, porque se lee siempre. Es skill si son los pasos de un trabajo puntual que ya se repitió (dos o tres veces), porque se lee solo al hacerlo. Cuando varias reglas hablan del mismo trabajo, se juntan en una skill y en las reglas queda una línea que la nombra.
