# PerchBot: grandes cambios y funciones nuevas

19 nov 2026 · Estado: en producción el commit 46bce00, 237 tests en verde.
(Sin la parte del modelo propio Qwen, que va aparte.)

---

## A. Posts de #help con datos de pago: ¿se pueden hacer privados?

**Discord no lo permite.** Un post de un foro lo ve siempre todo el que puede ver el foro: no existen los "posts privados". Lo que sí existe son los **hilos privados**, pero solo dentro de canales de texto normales; los ven las personas invitadas y el staff con permiso de "Gestionar hilos".

**Lo que el bot ya hace hoy:**
- Clasifica cada post nuevo, y uno de los tipos es "Account & billing" (💳). Además marca si solo el staff puede resolverlo.
- Detecta claves de API y tokens en los mensajes, borra el mensaje y avisa al miembro (automod).

**Propuesta: "escudo de privacidad"**
1. **Detectar datos sensibles:**
   - números de tarjeta, comprobando que sean válidos (algoritmo de Luhn) para no confundirlos con otros números;
   - IBAN, emails y teléfonos;
   - IDs de factura o pago (de Stripe: `in_…`, `pi_…`, `ch_…`, `sub_…`);
   - opcionalmente, capturas de recibos, con visión.
2. **Si un mensaje lleva datos sensibles:**
   - el bot lo borra al momento;
   - le manda al miembro por privado su texto con los datos tapados;
   - deja en el hilo: "He quitado un mensaje con datos de pago, por tu seguridad".
3. **Si el tema es la facturación de su cuenta** (cobros, reembolsos, cancelaciones), aparece un botón **"Pasar a privado"**:
   - el bot crea un **hilo privado** en un canal solo para staff (por ejemplo `#billing-tickets`), invita al miembro y al staff, y copia allí un resumen sin datos sensibles;
   - cierra y bloquea el post público con la nota "movido a un canal privado por privacidad" (el estado `moved` ya existe);
   - le recuerda al miembro `support@perchai.app`.
4. **Nunca borra un post entero por su cuenta.** Eso lo decide el staff.

**Requisitos:**
- Un canal de texto solo para staff donde el bot tenga permiso de "Crear hilos privados", "Enviar mensajes en hilos" y "Gestionar hilos".
- En el foro, permiso de "Gestionar mensajes".

**Configuración:** `helpForum.privacy { enabled, ticketChannelId, deleteSensitive, detectBilling }`

**Dónde va el código:**
- Detectar: `src/services/linkSafety.js` (junto a `findSecrets`).
- Borrar y avisar: `src/bot/automod.js`.
- Botón y traslado: `src/services/forumTriage.js`.

---

## B. Los 9 grandes cambios

**1. Datos de Perch que se actualizan solos**
- Hoy precios, planes y modelos se editan a mano en `data/perch_facts.json`. Por eso el bot decía que Gemini 4 Neon "no existía".
- Cada noche leería la web y los anuncios, detectaría qué ha cambiado y lo propondría al staff: "Pro pasa de $10 a $15, ¿apruebo?". Con un clic, queda actualizado.
- Dónde: `src/services/docsSync.js`, `src/knowledge/facts.js`.

**2. Control de calidad automático cada noche**
- Repite preguntas reales de miembros, y un juez de IA puntúa las respuestas y avisa si la calidad baja.
- Si baja, bloquea el siguiente despliegue.
- Base que ya existe: `scripts/bench_replay.js --judge`. Falta que corra solo y que tenga una cuota aparte.

**3. El ciclo con Devin (#devin)**
- PerchBot reproduce cada bug y se lo pasa a Devin con los logs.
- Devin escribe un test que falle, lo arregla y abre la corrección en GitHub. Tú revisas desde Discord.
- Para bugs del producto de Perch: un script de reproducción mínimo adjunto al ticket.
- Necesita el repositorio privado en GitHub.

**4. Panel para el founder**
- Una web con:
  - qué pregunta más la gente;
  - qué no sabe responder el bot (huecos en la documentación);
  - bugs por zona del producto;
  - el humor de la comunidad;
  - la velocidad de respuesta.
- Hoy solo existe el informe semanal en Discord (`src/services/feedback.js`) y el panel básico (`src/web/`).

**5. Seguimiento de cada ayuda**
- Botones bajo cada respuesta: "¿te ha servido?" (sí / no / hablar con alguien).
- Lo que funciona se guarda como solución; lo que no, avisa al staff.
- La tabla `answer_feedback` ya existe.

**6. Reproducción de bugs de la app de escritorio en Windows y Mac**
- Hoy la app de escritorio solo se prueba en Linux.
- Un agente que use el ordenador abriría la app en las máquinas de GitHub (Windows y macOS), seguiría los pasos del bug y adjuntaría capturas.
- Dónde: `src/services/reproRemote.js` y el repo `perch-repro-runners`.

**7. Varios idiomas**
- El servidor es en inglés, pero entran miembros que escriben en español, chino, etc.
- Responder en su idioma por mensaje privado o en un canal propio, manteniendo el inglés en los canales públicos.

**8. Para cualquier comunidad**
- Separar la configuración de Perch (docs, canales, normas) para que otra comunidad instale el bot apuntando a su propia documentación.
- Un solo código para Discord, Reddit y Slack.
- Es lo que haría el proyecto vendible o publicable como código abierto.

**9. Infraestructura que no dependa de un solo servidor**
- Antes de la mudanza de enero (el crédito de Akamai acaba el 1 feb 2027):
  - copia continua de la base de datos a un almacenamiento externo;
  - el código en GitHub;
  - un entorno de pruebas aparte (hoy las pruebas gastan la cuota de producción);
  - las claves en un gestor seguro;
  - alertas que lleguen aunque Discord falle.

---

## C. 5 funciones nuevas

### 1. Radar de incidencias desde los propios miembros
- **El problema:** el bot ya vigila las páginas de estado de Perch cada pocos minutos, pero muchas caídas son parciales (un modelo concreto, el login en Windows, una región), y los miembros las notan antes. Cuando 4 personas escriben "Gemini no responde" en 20 minutos, nadie une los puntos hasta que el founder lo lee.
- **Cómo funciona:**
  - Cada mensaje o post que describe un problema se compara por significado con los de la última media hora (usa los embeddings que ya existen).
  - Si 3 o más personas distintas reportan lo mismo en menos de 30 minutos, llega al staff una tarjeta "Posible incidencia": resumen, mensajes de ejemplo, zona del producto y cuándo empezó.
  - **"Confirmar"** publica un aviso fijado en #general y #help, y desde ese momento el bot responde "es una incidencia conocida, el equipo está en ello" y la añade a la lista de problemas conocidos.
  - **"Resuelto"** publica el fin de la incidencia y responde a todos los que la reportaron.
- **Por qué importa:** el founder se entera en minutos, los miembros reciben la misma respuesta y hay menos posts repetidos.
- **Se apoya en:** `statusWatch.js`, `knownIssues.js`, las tarjetas y botones de `forumTriage.js` y `solutions.embed`.

### 2. "A mí también" y aviso cuando se arregla
- **El problema:** cuando se arregla un bug, solo se entera quien lo reportó. Los demás afectados nunca lo saben, y el founder no ve a cuánta gente afecta cada bug.
- **Cómo funciona:**
  - Un botón **"🙋 A mí también"** en cada post de bug y en la lista de problemas conocidos.
  - También cuenta las respuestas tipo "same here" (ya se detectan) y los duplicados encontrados por significado.
  - La tarjeta del staff muestra "afecta a 7 miembros", y la gravedad sube sola cuando el número crece.
  - Cuando el bug pasa a "fixed" (por un botón del staff, por la re-comprobación automática o por una versión nueva), el bot avisa a todos los apuntados con la versión y el comando para actualizar, y pregunta "¿te sigue pasando?" para reabrirlo si hace falta.
- **Datos nuevos:** tabla `bug_subscribers (report_id, user_id, at, source)`.
- **Por qué importa:** cierra el círculo con todos los afectados y prioriza por impacto real.

### 3. Tablero de ideas con votos
- **El problema:** las ideas se pierden entre el foro y el chat, con duplicados por todas partes. El founder no tiene una lista ordenada, y la gente no sabe si se ha escuchado su idea.
- **Cómo funciona:**
  - Las ideas del foro (ya se clasifican como "feature request") y las peticiones detectadas en el chat se agrupan por significado en una sola idea por tema.
  - Se vota con 👍 o con un botón; al fusionar duplicados se suman los votos (la lógica de fusión de votos de las AMAs ya existe).
  - Un mensaje fijado muestra el top 10 en vivo.
  - Cada semana el founder recibe un resumen: ideas nuevas, las que más suben y quién las pide (por plan).
  - Estados: "en revisión", "planeada" y "publicada" (los comandos de owner `planned #12` y `shipped #12` ya existen). Al publicarse, se avisa a todos los que votaron con el enlace al changelog.
- **Por qué importa:** el founder sabe qué construir y la comunidad se siente escuchada.

### 4. Doctor de logs
- **El problema:** los reportes de bugs llegan sin información (versión, sistema, error), o con logs enormes y a veces con claves dentro. El staff pierde tiempo preguntando "¿qué versión?, ¿qué sistema?".
- **Cómo funciona:**
  - El miembro adjunta un `.log` o `.txt`, o pega la salida. Si falta, el bot le dice el comando exacto: `perch status`, o dónde está el log de la app según su sistema.
  - Primero **tapa las claves** (`redactSecrets` ya existe; se añadirían los emails).
  - Luego saca los datos: versión de la CLI o de la app, versión de Node, sistema, terminal, códigos de error y la "firma" del error (las primeras líneas del stack trace).
  - Lo compara con los problemas conocidos, las soluciones guardadas y las reproducciones. Si coincide: "esto es el #43, arreglado en la 2.4.141, actualiza".
  - Si es nuevo, rellena solo el reporte del bug (versión, sistema, pasos) y lanza la reproducción con esa misma versión de Node y ese sistema.
- **Por qué importa:** respuestas más rápidas y exactas, mejores reproducciones y más privacidad.

### 5. Reputación de ayudantes
- **El problema:** todo el soporte recae en el bot y el founder. Los miembros con experiencia ayudan sin recibir ningún reconocimiento, y el bot no sabe en quién confiar.
- **Cómo funciona:**
  - Cuando un hilo se resuelve gracias a la respuesta de un miembro, ese miembro gana puntos. Cuenta cuando el autor lo confirma ("thanks @x, that worked" o lo marca resuelto tras su mensaje) o cuando el staff marca "solved by @x".
  - Ranking mensual público, y el rol **"Community Helper"** automático al llegar a cierto nivel (el bot ya sabe dar roles).
  - Sus soluciones entran en la memoria de soluciones con más peso.
  - Cuando el bot no sabe algo, puede sugerir a un ayudante con experiencia en ese tema: "@x resolvió 3 problemas parecidos en Windows".
  - **Anti-trampas:** los puntos solo cuentan con la confirmación del autor del hilo o del staff, con un límite semanal entre las mismas dos personas.
- **Por qué importa:** el soporte crece con la comunidad, se premia a quien ayuda y el bot aprende de las mejores respuestas.

---

## D. Orden recomendado

1. **Infraestructura (B9) y código fuera del Mac.** Tiene fecha límite.
2. **Escudo de privacidad (A).** Datos de pago a la vista de todos es un riesgo legal y de confianza.
3. **Datos auto-actualizados (B1) y control de calidad nocturno (B2).** Que el bot no diga cosas viejas ni empeore sin que nadie se entere.
4. **"A mí también" (C2) y radar de incidencias (C1).**
5. **Panel del founder (B4), tablero de ideas (C3), doctor de logs (C4) y reputación (C5).**
6. **Ciclo con Devin (B3), varios idiomas (B7), escritorio en Windows/Mac (B6) y para cualquier comunidad (B8).**

---

## E. Para Devin

- **Código limpio** (sin claves ni historial): `~/PerchBot-backups/code/perchbot-2026-11-19/` (o el `.tar.gz` de al lado).
- **Tests sin ninguna clave:** `npm install && npm test`. Son 237 tests, sin red ni modelos reales.
- **Variables:** `.env.example` las lista todas, sin valores.
- **Secretos:** NUNCA al repositorio ni a Devin. Si Devin necesita arrancar el bot, crea un bot de Discord de pruebas aparte, con claves aparte, y mételas en el apartado de secretos de Devin, no en un archivo.
- **Copia privada de los secretos de producción**, solo para restaurar el bot si se pierde el servidor: `~/PerchBot-backups/secrets/`. No se sube a ningún sitio.
