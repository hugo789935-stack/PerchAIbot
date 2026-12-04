# PerchBot — asistente de Perch AI para Discord

Bot de la comunidad de **Perch AI** y su panel de control web.

- Presenta Perch AI como lo que es ahora: sobre todo una **herramienta de programación** (Perch Code en el CLI, Perch Terminal Desktop, la web y los cloud agents). Roost reparte las tareas entre modelos abiertos; Gemini, Claude y GPT se fijan a mano en Pro.
- Responde preguntas sobre Perch AI con modelos gratis: **Nemotron 3.5 Super VL** en NVIDIA primero (también lee imágenes), Nemotron 3.5 Lightning de respaldo rápido y OpenRouter detrás. Gemini en Vertex AI está apagado desde el 17/11/2026 (`AI_GEMINI=off`) y su clave de Google Cloud se borró el 20/11/2026: para volver a usarlo hacen falta una clave nueva (`AI_API_KEY`, `GCP_PROJECT_ID`) y quitar esa línea.
- Cita la documentación oficial (`perchai.app/llms-full.txt`), que se sincroniza sola cada 6 horas.
- Modera el servidor (AutoMod contra phishing, porno, malware, spam y raids; honeypot), atiende el foro de ayuda (etiquetas automáticas, primera respuesta, aviso al equipo cuando alguien reporta un bug) y gestiona roles.
- Envía imágenes oficiales, genera tablas comparativas con la marca y crea imágenes nuevas (Nano Banana) solo cuando se le pide.
- **Sin slash commands para miembros:** se le habla con una mención, respondiendo a uno de sus mensajes o empezando con "perchbot". También contesta solo las preguntas que nadie ha respondido y reacciona a algunos mensajes. Una pregunta sobre Perch dirigida al fundador ("@Perch AI any word on ACP?") la contesta el bot si el fundador no ha respondido en 3 minutos (`autoAssist.founderWaitSeconds`, `autoAssist.answerFounderQuestions: false` lo desactiva).

## Puesta en marcha

```bash
npm install
cp .env.example .env      # rellena DISCORD_TOKEN, NVIDIA_API_KEY (u OPENROUTER_API_KEY), DASHBOARD_PASSWORD
npm run sync-docs         # descarga la documentación oficial (opcional: el bot también lo hace solo)
npm start                 # bot + panel
```

- Solo el panel, sin conectar el bot a Discord: `npm run dashboard`.
- Tests (sin red y sin tocar tu base de datos): `npm test`.
- Requiere **Node 22.5 o superior**, porque usa `node:sqlite`.

### Docker

```bash
docker compose up -d --build
```

El panel queda en `127.0.0.1:3000`. Para exponerlo, pon delante un proxy con HTTPS, `DASHBOARD_SECURE_COOKIE=true` y `DASHBOARD_TRUST_PROXY` con la dirección del proxy (por ejemplo `loopback, 172.16.0.0/12`), para que el límite de intentos de login cuente a cada visitante por separado. `/healthz` solo dice si está activo; el detalle está en `/api/system/health`, con sesión. Los datos persisten en `./data`.

### En producción: servidor de Akamai (Linode)

Desde el 15/11/2026 PerchBot corre 24/7 en el Linode `perch-repro` (Frankfurt, Ubuntu 22.04, 4 CPU / 8 GB), en `/root/perchbot`, con Docker (`restart: unless-stopped`, hora de España). **La copia viva está ahí**: `perch.db`, `data/config.json` (lo que cambies en el panel) y `.env`. No arranques el bot en ningún otro sitio a la vez (Mac, VM de Google), o contestará todo dos veces.

Se paga con un crédito promocional de 100 $ que caduca el 1/2/2027 y da para hasta mediados de enero. Antes de eso hay que mudarlo (pasos abajo) o borrar el Linode: apagado sigue cobrando. Ya no depende de Google Cloud: la clave de Gemini y la VM se borraron el 20/11/2026.

- Subir cambios: `scripts/deploy_ssh.sh` (detalles abajo).
- Copias de la base de datos: cada noche en el servidor (`data/backups`, 14 días, comprobadas con `quick_check`) y cada día a las 12:00 en el Mac (`~/PerchBot-backups`: las 14 últimas más una por semana durante unos 3 meses; cada copia se comprueba antes de guardarla y una rota queda aparte como `.corrupt`). `scripts/install_backup_agent.sh` instala la tarea.
- Restaurar una copia (el bot parado unos segundos):
  1. `scp ~/PerchBot-backups/perch-AAAA-MM-DD.db.gz "$(cat .perch-host)":perchbot/data/` (o usa una de `data/backups` del propio servidor).
  2. En el servidor: `cd ~/perchbot && docker compose stop perchbot && cd data && mv perch.db perch.db.old && rm -f perch.db-wal perch.db-shm && gunzip -c perch-AAAA-MM-DD.db.gz > perch.db && chown 1000:1000 perch.db && cd .. && docker compose start perchbot`.
  3. Comprueba `docker logs --tail 20 perchbot` y borra `perch.db.old` cuando todo vaya bien.
- Ver los registros: `ssh -i ~/.ssh/perch_repro_ed25519 "$(cat .perch-host)" 'docker logs --tail 50 perchbot'`
- Al lado corre el sandbox que reproduce bugs (`perch-repro`, ver [Reproducir bugs](#reproducir-bugs-el-sandbox)). `scripts/deploy_ssh.sh` despliega los dos.
- Abrir el panel: `ssh -i ~/.ssh/perch_repro_ed25519 -L 3000:localhost:3000 "$(cat .perch-host)"` y luego <http://localhost:3000>.

### La VM de Google Cloud (antes)

La VM `instance-20260821-210956` se borró el 20/11/2026: el bot solo corre en Akamai. `scripts/deploy_vm.sh` ya no tiene a dónde desplegar.

### Otro servidor por SSH (Akamai/Linode, Hetzner…)

Los mismos pasos sin `gcloud`. El servidor y la clave salen de `PERCH_HOST` (o, si no, del archivo `.perch-host`, que está fuera de git) y `PERCH_SSH_KEY` (por defecto `~/.ssh/perch_repro_ed25519`).

- Primera vez: `scripts/setup_host.sh`. Actualiza Ubuntu, activa las actualizaciones de seguridad automáticas, deja entrar solo con clave SSH, abre en el firewall solo el SSH e instala Docker. Se niega a seguir si la clave no entra.
- Subir cambios: `scripts/deploy_ssh.sh` (`--facts` como en la VM; `--build` solo construye la imagen, sin arrancar el bot).
- Mudanza desde otra máquina, con el bot parado el menor tiempo posible:
  1. `scripts/deploy_ssh.sh --build` en el servidor nuevo.
  2. Parar el bot viejo: `sudo docker compose stop` en su `~/perchbot`.
  3. Copiar `.env` y `data/` del viejo al `~/perchbot/` del nuevo.
  4. `scripts/deploy_ssh.sh` (arranca el bot nuevo).
  5. Cuando todo funcione, `sudo docker compose down` en el viejo. No borra datos; para volver atrás, `sudo docker compose up -d` allí.
  6. Borrar las copias del archivo con el `.env` que hayan quedado por el camino.

## Cómo responde

```
mensaje → analyzer (idioma, intención, complejidad)
        → contexto previo: docs oficiales (FTS5), precios, medios, hilo…
        → modelo (NVIDIA / OpenRouter, o Gemini si está encendido) con function calling (hasta 4 rondas)
        → si el modelo falla: respuesta honesta con el enlace a la doc relevante
        → telemetría (latencia, tokens, herramientas, estado) en SQLite
```

- **Modelo**: Nemotron 3.5 Super VL y luego Lightning en NVIDIA (`NVIDIA_MODELS`, `AI_FREE_ORDER=nvidia,openrouter,…`). Con 40 preguntas reales Super VL salió más rápido (mediana 4,2 s frente a 5,2 s) y se inventó menos cosas. Piensa en todas las vueltas, porque prima la calidad (`AI_THINK_FIRST_ONLY=1` para pensar solo al elegir qué buscar: unos 2 s más rápido, un poco menos fino). Si tarda más de 8 s arranca el siguiente en paralelo; un modelo que el proveedor retira (410) se salta un día. Las respuestas en JSON (triage, filtros, perfiles) y la charla corta van sin "pensar" (`NVIDIA_THINKING=json-off`, por defecto), que es 5–8 veces más rápido. Las llamadas a herramientas que el modelo escribe como texto se ejecutan igual y nunca llegan a Discord.
- **Probar sin tocar el bot** (ojo: usan las mismas claves que el bot, con su límite de NVIDIA de unas 40 peticiones por minuto y las 50 diarias gratis de OpenRouter; los scripts hacen pausas, pero no conviene lanzar muchas tandas seguidas):
  - `scripts/bench_remote.sh [--answers] [--q "pregunta|otra"] [--image public/assets/x.jpg] [--set NVIDIA_THINKING=off]`: prueba el código local contra los modelos reales en un contenedor desechable del servidor, con una copia de la base de datos.
  - `BENCH_SCRIPT=scripts/bench_replay.js scripts/bench_remote.sh --n 40 [--judge]`: repite preguntas reales de miembros y marca las respuestas que rompen las normas; con `--judge` otro modelo compara cada respuesta con la que se dio entonces y lista los datos que se contradicen (muchos son cambios esperados: modelo nuevo, promociones que terminaron).
  - `BENCH_SCRIPT=scripts/bench_triage.js scripts/bench_remote.sh [--replies] [--draft 17]`: triage de posts de ejemplo (y la primera respuesta que verá el miembro), el filtro de "¿contesto?", perfiles, el borrador para el staff y el escaneo de imágenes del automod.
  - Más opciones de `bench_ai.js`: `--chain` (una conversación con seguimientos), `--auto` (respuestas sin mención), `--forum` (seguimientos en el foro).
  - `scripts/bench_all.sh [--set …]`: todo lo anterior y los tests de una vez, con un resumen corto.
  - `BENCH_DISCORD=1 BENCH_SCRIPT=scripts/bench_discord_owner.js scripts/bench_remote.sh`: las órdenes de los dueños contra Discord de verdad, solo en el servidor de pruebas (se conecta en modo prueba, sin atender a nadie; los mensajes llevan [TEST]).
- **Datos oficiales**:
  - `data/perch_facts.json`: planes, precios, modelos, pase DeepSeek, enlaces y soporte. Es la única fuente de verdad para los datos clave, y se puede editar sin reiniciar.
  - `data/perch_docs.md`: documentación completa indexada.
  - `data/perch_site.md`: las páginas de producto que no están en la documentación (Perch Code, Roost, CLI, Desktop, Cloud Agents, Remote Control, Flock). Se descargan solas con cada sincronización y el bot las usa para hablar de programación, agentes y Git.
  - `data/x_posts.json`: posts recientes de @PerchTerminal, porque X no tiene feed público.
- **Competencia**: `data/competitors.json`. Solo se citan precios de los competidores verificados; para el resto el bot enlaza su web.
- **Escalado**: en el foro de ayuda, si alguien reporta un bug, el bot avisa al usuario o rol configurado **una vez por hilo**. En el resto de casos nunca hace ping a nadie.
- **Estilo**: respuestas completas (pasos exactos, comandos, límites, qué plan lo incluye) y casi sin emojis: el formateador quita los emojis decorativos de listas y títulos y deja como mucho uno.

## Cómo se le habla (sin slash commands)

- **Mención** (`@PerchBot …`), **respuesta** a uno de sus mensajes o **su nombre** al principio o al final ("perchbot, how do I install the CLI?", "thanks perchbot").
- **Preguntas sin responder:** si alguien pregunta algo de Perch AI en un canal de chat (general, help, support, questions…; se puede fijar la lista en el panel) y en ~45 s nadie le contesta, el bot responde solo. Antes mira lo que se ha dicho después: si otra persona ya respondió, si el autor dijo "nvm" o si la pregunta no va con él, no dice nada (el modelo contesta `SKIP` y no se publica). Límites: un aviso por canal cada 2 min, 20 por hora y 3 por persona cada 10 min.
- **Reacciones:** 👋 al primer saludo de alguien nuevo, 💚 cuando le dan las gracias (también justo después de ayudar a alguien), y en el foro ✅ cuando el autor dice que ya está arreglado, marcando el post como resuelto.
- **Vídeos e imágenes por su cuenta:** si preguntan cómo funcionan Cloud Agents, CLI agents o Artifacts, adjunta el vídeo oficial; si preguntan qué modelos incluye Pro o Ultra, la tarjeta del plan. Cada cosa como mucho una vez cada 6 h por canal.
- Todo se ajusta en el panel, pestaña **AI & Knowledge → Joining in without slash commands** (`autoAssist` y `media.autoPost` en la config).

## Foro de ayuda: triage

Cuando alguien abre un post en un foro gestionado (`helpForum.channelIds`):

1. **Clasifica** el post en: bug, pregunta, petición de función, cuenta/pagos, feedback u otro. Además estima la **gravedad** y el **área** (Desktop, CLI, Web…).
2. **Analiza las posibles causas como hipótesis.** El bot **no tiene el código de Perch AI**: solo usa el post, las capturas, la documentación pública y los reportes anteriores. También detecta duplicados.
3. **En el hilo** solo responde que queda **anotado** (ticket #N) y pide lo que falta. No da diagnósticos. Los datos de cuenta o pago se piden únicamente por email privado a soporte. Si el post es una **pregunta**, la responde con la documentación.
4. **En el canal de staff** publica **una tarjeta por informe** (un solo mensaje, para que cada caso se distinga): `🐞 Bug #12`, `💡 Suggestion #13`, `💳 Account & billing #14`… con gravedad, área, resumen, veredicto (hipótesis), causas, datos que faltan y casos parecidos, más un botón **Open post**. Cada tarjeta abre **su propio hilo** con el análisis completo (pasos, razonamiento, siguientes pasos, docs) y las actualizaciones posteriores. Si la gravedad llega a `triagePingSeverity` (por defecto `critical`), avisa al usuario o rol configurado.
5. **Account & billing con dinero de por medio** (cobros, reembolsos, facturas, tarjetas, suscripción) o con un email: el post pasa a un **hilo privado** en `🔒︱private-help` (se crea solo junto al foro; `helpForum.privacy.channelId`). Solo lo ven el autor y el staff. El bot copia allí el texto (con claves, contraseñas, tarjetas e IBAN tapados) y las capturas, borra el mensaje público y deja el post cerrado con el enlace. Los problemas de login se quedan públicos. Un owner puede mover cualquier ticket con `private #12`. Los mensajes de esos hilos no se archivan. `helpForum.privacy.autoMove: false` lo apaga.
   - **Canal según el tipo:** `helpForum.triageRoutes[forumId][categoria]` manda cada tipo a su canal (por ejemplo, las sugerencias a uno propio); lo que no tenga ruta va a `helpForum.triageChannels[forumId]`. En el servidor de pruebas, sugerencias y feedback van a #ddd y el resto a #perchbot. Las sugerencias llevan 👍/👎 para priorizar.
5. Cuando el autor añade información en el hilo, el bot la registra con una reacción, **reanaliza** el caso, lo cuenta en el hilo de la tarjeta y **actualiza la tarjeta** si cambia el veredicto. Si cambia de tipo (por ejemplo, de "other" a bug), la tarjeta se mueve al canal que toca y la antigua queda marcada como movida.
6. **Botones del staff en cada tarjeta:** Seen, Fixed, Need info y Not a bug (en sugerencias: Planned, Shipped, Not planned). Cambian el estado de la tarjeta, ponen la etiqueta Solved cuando toca y avisan al autor en su hilo con un mensaje claro.
7. **Botón para el autor:** el acuse del hilo lleva **Mark as solved** (y las preguntas respondidas, "Did that answer it?").
8. **Aviso por inactividad:** si un post de bug, pregunta o cuenta lleva `helpForum.checkInDays` días (3 por defecto) sin mensajes, el bot pregunta una vez si sigue pasando, con **Mark as solved** / **Still happening**; lo segundo reabre la tarjeta y avisa al staff. El aviso menciona al fundador (Perch AI; `helpForum.checkInPingOwner: false` lo quita).
   - Si alguien pregunta en el hilo "is it still open?", "any update?" o "¿sigue abierto?" (con o sin mencionar al bot), el bot menciona al fundador, como mucho una vez al día por ticket.
   - Si el autor o alguien del staff escribe que ya está arreglado ("it's fixed", "works now", "he fixed it") o contesta "Yes!" / "yeap" a una pregunta como "was this resolved?" o "is it fixed now?", el ticket pasa a Fixed (Solved si no es un bug) y se cierra; responder lo reabre. "The fix didn't work" no cuenta, y un miembro cualquiera no puede cerrarlo.
   - Los posts "Need info" sin respuesta `helpForum.staleCloseDays` días (7) después del aviso se cierran con educación; el ticket conserva su estado y cualquier respuesta lo reabre.
   - El tablón **Known issues** se actualiza a los pocos segundos de cada cambio de estado y, aunque no cambie nada, renueva su hora cada hora.
9. Cuando el autor dice que ya está ("fixed it, thanks", "solved") o escribe `!solved`, el bot reacciona ✅, la tarjeta pasa a **✅ Solved** y el hilo lo registra.

### Reproducir bugs: el sandbox

En cada bug el bot prueba lo que puede por su cuenta y lo cuenta en el hilo de la tarjeta (`🔁 Repro check`). Si se reproduce, la tarjeta lo marca. En el servidor de Akamai lo hace un **sandbox** aparte (`repro/`, servicio `repro` de `docker-compose.yml`) que usa los productos de verdad, sin cuenta y desde carpetas vacías:

- **Perch CLI:** instalación limpia de la versión del usuario (o la última) con `npm`, como la haría él (scripts de instalación activados), en su versión de Node si la dice, en la mínima que pide la CLI (22) y en la más nueva (hay 20, 22, 24 y 26). Luego `perch --help` y `perch status`, y si el post habla de ACP (Zed, JetBrains), el arranque de `perch acp` (`initialize` y `session/new`). En Node 20 se ve el mismo aviso que recibe el usuario ("Perch needs Node 22 or newer").
- **Pantalla interactiva de la CLI (TUI):** si el bug es de menús, teclas o cómo se dibuja (seleccionar un comando, redimensionar…), la IA convierte los pasos del post en pulsaciones (solo teclas de una lista fija). El sandbox las teclea en la CLI real dentro de un terminal (tmux + xterm), saca **capturas del terminal** tras cada paso, y la IA compara las pantallas (también lo que se ha desplazado hacia arriba) con el bug. La línea dice "Looks reproduced (AI read of the screens)" cuando lo ve claro. Sin cuenta no se puede probar nada que necesite una respuesta del modelo.
- **Perch Terminal:** baja la versión de Linux (`.deb`, una vez por versión), la abre en una pantalla virtual y comprueba si arranca, si abre la ventana, si se cierra sola o se queda en blanco. Adjunta **capturas** de la ventana.
- **Web:** abre la página del post (o chat.perchai.app) en Chromium y mira el estado, el tiempo de carga, los errores de consola y las peticiones fallidas. También adjunta una captura (en tamaño móvil si el post habla de iPhone o Android).

**Vídeos según el bug:** la prueba de la TUI siempre se graba (MP4, con la tecla que se pulsa en una esquina). El arranque de Perch Terminal también. La web solo cuando el post habla de algo que se mueve (carga, spinner, se queda en blanco, parpadea…). Discord reproduce los MP4 dentro del chat. Se apaga con `helpForum.repro.video: false`.

**Re-comprobación en cada versión nueva:** cada 30 minutos (`helpForum.repro.watchMinutes`) el bot mira si hay una `perchai-cli` nueva en npm o una descarga nueva de Perch Terminal para Linux. Si la hay, vuelve a probar los bugs abiertos que se reprodujeron (la TUI con las mismas teclas que la primera vez, sin volver a preguntar a la IA) y lo dice en la tarjeta: "still happens in perchai-cli X" o "looks fixed in X" (la tarjeta muestra ✅ Looks fixed). Solo lo ve el staff. La primera pasada tras un despliegue solo apunta las versiones. Se apaga con `helpForum.repro.watch: false`.

**Windows y macOS de verdad (GitHub Actions):** si el post es de Windows o macOS, el bot además lanza el workflow `repro` en un repo público de GitHub (contenido en `repro/github/`), que corre en máquinas Windows y macOS de GitHub: instala la CLI, `--help`, `status`, ACP, e instala y abre Perch Terminal con capturas. Tarda unos minutos, así que su resultado llega como un segundo mensaje en la tarjeta. En un repo público los minutos son gratis, pero todo se ve, así que el workflow solo recibe versiones (nunca el texto del post) y el resultado viaja cifrado con la clave pública `repro/github/bot-public.pem`; la privada está solo en el servidor (`data/repro-github.key`, se crea con `scripts/repro_github_keys.js`). Para activarlo: `helpForum.repro.github.repo` (`usuario/repo`) en `data/config.json` y `REPRO_GITHUB_TOKEN` en `.env` (token fine-grained solo para ese repo: Actions, Contents y Workflows en lectura y escritura).

**Agente que usa la app:** para bugs de Perch Terminal (y de la web contados como pasos: "hago clic en…"), el sandbox abre la app con la depuración remota activada y el bot la usa paso a paso: la IA ve la pantalla como texto (título, dirección, texto visible, lo que hay escrito en cada campo y una lista numerada de botones y cajas) y responde una acción (clic, escribir, tecla, scroll, esperar), hasta 12 (`helpForum.repro.agent.maxSteps`). No le hace falta ver imágenes, así que vale un modelo solo de texto (como el DeepSeek de Perch). Si dice "reproducido", una segunda comprobación lo tiene que confirmar. Nunca escribe emails, contraseñas ni claves, y nunca abre pagos, mejoras de plan, borrar cuenta o cerrar sesión. Sin sesión de prueba se queda en la pantalla de inicio de sesión. Para que entre con la cuenta de prueba (en Perch AI Web y en Perch Terminal): `scripts/perch_web_login.sh start`, iniciar sesión desde `chrome://inspect` en el Mac y `scripts/perch_web_login.sh finish`. La sesión queda en `data/repro-session.json` (modo 600, nunca va a las máquinas de GitHub) y el bot la renueva tras cada prueba; las pruebas con sesión van de una en una.

**Workarounds probados y respuesta al usuario:** cuando la repetición de la CLI confirma el bug, prueba hasta 2 alternativas (por ejemplo escribir el comando entero) y dice cuáles funcionan. Una vez por ticket, el hilo del usuario recibe qué se reprodujo y dónde, el workaround que funcionó en la prueba (o lo que sugiere la documentación) y que es una comprobación automática, no un arreglo oficial. Se apaga con `helpForum.repro.tellMember: false`.

**Fixed: etiqueta y cierre:** cuando el staff pulsa **Fixed**, el post se etiqueta `🛠️ Fixed` (o Solved si el foro no tiene Fixed) y se cierra (archivado, no bloqueado). Si el autor responde "thanks, works now", se vuelve a cerrar; cualquier otra respuesta reabre el ticket y repite las pruebas. La re-comprobación de cada versión nueva también lo cierra sola, pero solo si **todas** las pruebas que vieron el bug (TUI, agente, Windows, macOS) dicen claramente que ya no sale, **dos veces seguidas**; si alguna no queda clara, avisa al staff y deja el post abierto. Se apaga con `helpForum.closeOnFixed: false` (todo) o `helpForum.repro.autoCloseFixed: false` (solo el cierre automático).

**Agente de la CLI paso a paso:** si la repetición con teclas fijas no muestra el bug (o no se pudo planear), una IA maneja la pantalla de la CLI tecla a tecla, leyendo el terminal después de cada paso, como haría una persona: si el menú no es como decía el post, prueba el otro camino. Hasta 12 pasos (`helpForum.repro.tuiAgent.maxSteps`), nunca escribe emails, URLs, claves ni `/login`, y un "reproducido" lo confirma una segunda lectura. Si lo reproduce, el camino que siguió se guarda como plan de teclas: las re-comprobaciones y el bisect repiten exactamente eso. `helpForum.repro.tuiAgent.enabled: false` lo apaga.

**Agente de la app en Windows/macOS de verdad:** para bugs de Perch Terminal, además del agente en Linux, otro run de GitHub instala la app en una máquina Windows (o macOS) real, la abre con la depuración remota y el mismo agente la usa paso a paso. Como ni el bot ni la máquina de GitHub pueden conectarse el uno al otro, los mensajes van por una rama temporal del repo de runners (`s-<id>`), que el bot crea y borra: la máquina genera una clave de sesión que solo el bot puede abrir (RSA) y todo lo demás va cifrado con ella (AES-GCM), así que en el repo público no se lee nada y una orden que no venga del bot se rechaza. Las cookies de una cuenta de prueba nunca se mandan a GitHub. Llega como mensaje aparte. `helpForum.repro.agent.remote: false` lo apaga.

**En qué versión empezó (bisect):** cuando la repetición de la CLI reproduce el bug, el bot repite las mismas teclas en versiones anteriores (de 3 en 3, a la vez) hasta encontrar la primera que lo tiene y la última que no ("Started in 2.4.120: 2.4.119 doesn't show it"). Busca en las 16 versiones anteriores y, si hasta la más vieja lo tiene, en 48. Si se probó una versión antigua, también prueba la más nueva: si ahí ya no sale, se lo dice al miembro ("updating should fix it"). Llega como un mensaje aparte en el hilo de la tarjeta y la tarjeta lo muestra. `helpForum.repro.bisect: false` lo apaga y `helpForum.repro.bisectMax` cambia el tamaño de la ventana.

**Log propio de Perch Terminal:** la app escribe `desktop-runtime.log` en su carpeta de datos (`%APPDATA%\Perch AI Desktop\` en Windows, `~/Library/Application Support/Perch AI Desktop/` en macOS, `~/.config/Perch AI Desktop/` en Linux): cierres del proceso de la ventana, páginas que no cargan, errores de consola y fallos del servidor MCP. El bot lo lee después de cada arranque (sandbox, Windows y macOS) y un cierre o un fallo de carga cuenta como reproducido. A quien reporta que la app se cierra, se queda en blanco o no abre, el acuse le dice dónde está el log, y la IA sabe leer sus códigos de error.

**Límite de peticiones a la IA a la vez:** `ai.maxConcurrent` (3 por defecto); las demás esperan su turno. Para un modelo propio (como el DeepSeek de Perch), mejor 2.

**Varias a la vez:** el sandbox hace hasta 4 pruebas a la vez (`REPRO_PARALLEL` en `docker-compose.yml`); las demás esperan su turno, no se pierde ninguna. Las pruebas de un mismo post (CLI, TUI, Perch Terminal, web) también arrancan juntas. Medido en este servidor: 6 pruebas mezcladas a la vez tardaron 29 s y usaron 2,5 GB; el límite es la CPU.

**Prueba en vivo de punta a punta:** en el foro privado de pruebas (`helpForum.selfTestForumId`), un post "[TEST] …" que crea el propio bot pasa por el flujo normal (triage, sandbox, vídeos), igual que el de un usuario. Fuera de ese foro, los posts de bots se siguen ignorando.

**Tokens de IA:** solo la prueba de la TUI usa IA (una llamada para convertir el post en teclas y otra para leer las pantallas). El resto de comprobaciones (instalar, abrir, web) no gasta tokens. La línea final de cada prueba dice cuántas llamadas y tokens usó.

Sin el sandbox (Mac, VM de Google) el bot hace lo de antes: comprobar las webs y la descarga, y una instalación básica de la CLI dentro de su propio contenedor.

**Aislado del bot:** el sandbox no tiene el `.env` ni `data/`. Va en su propia red, que el firewall del servidor (`perch-repro-firewall`) mantiene fuera de las redes privadas y del servicio de metadatos. Su disco es de solo lectura y no tiene privilegios. Solo se comunica con el bot por ficheros en `repro-jobs/`, y el bot solo acepta de vuelta ficheros normales (nada de enlaces) y PNG de verdad. Lo que no puede ver: problemas solo de Windows o macOS, y nada detrás del inicio de sesión. Con una cuenta de pruebas del owner se podría añadir `perch run` y la app con sesión iniciada.

- Registros: `ssh -i ~/.ssh/perch_repro_ed25519 "$(cat .perch-host)" 'docker logs --tail 30 perch-repro'`
- Apagarlo sin tocar el bot: `helpForum.repro.sandbox: false` en `data/config.json`, o desplegar con `PERCH_REPRO=0`.

Los posts que son estafas, porno o malware (también por el título) no generan ticket: AutoMod borra el hilo entero. Los canales de staff por tipo se eligen también en el panel (pestaña Help Forum).

`/setup-forum` crea en el foro las etiquetas Bug, Question, Feature request, Account & billing, Feedback y Solved. La lista de tickets está en `GET /api/forum/reports`.

Prueba en vivo:

```bash
node scripts/live_forum_test.js <forumId>
```

## Lo que hace solo (sin que nadie lo pida)

- **Radar de versiones** (`src/services/releaseRadar.js`): cuando sale una perchai-cli nueva en npm o una build nueva de Perch Terminal, pasa una batería fija de pruebas sin IA en el sandbox y en un Windows real de GitHub:
  - pantalla de inicio con la versión, `/help`, `/model`, salir con Ctrl+C dos veces y la pantalla a 60 columnas;
  - `--help` y `status` en Node 22, 24 y 26, e instalación en Windows;
  - en la app de escritorio: que abra ventana, siga viva, no salga en blanco y su log no tenga cierres inesperados.

  Compara con la versión anterior y publica en el canal del staff qué se ha roto (con la captura), qué se ha arreglado y qué sigue roto. `radar.enabled: false` lo apaga.
- **Aviso en #changelog** (`changelogWatch.js`): si 3 horas después de una versión nueva nadie del equipo ha escrito en #changelog, el bot publica una nota breve: qué salió, cómo actualizar y lo que Perch dijo últimamente, con enlaces. Opciones: `changelog.delayHours`, `changelog.autoPost: false`.
- **Detector de caídas** (`statusWatch.js`): cada 5 minutos comprueba la web, el chat, la API y las descargas de Perch. Con 3 fallos seguidos:
  - avisa al staff;
  - publica en un canal público si `status.channelId` está puesto (y edita el mensaje cuando vuelve);
  - las respuestas a los posts nuevos y la IA dicen que es una caída conocida.
- **Aprende de X** (`xSync.js`): cada 2 horas lee @PerchTerminal con la API pública de FxTwitter, une los hilos del propio Perch y guarda los posts nuevos como noticias. A veces FxTwitter devuelve vacío: reintenta y, si no, prueba más tarde. En el panel hay un botón **Sync X now**.
- **Eventos de Discord** (`eventsSync.js`): cuando un post de X o un mensaje de #announcements describe algo con fechas (un fin de semana gratis, un directo, un AMA), la IA saca el nombre y las fechas y el bot crea un evento de Discord con el enlace. Cada fuente se mira una sola vez, nunca crea eventos pasados ni de más de 14 días, y avisa al staff. `events.autoCreate: false` lo apaga.
- **Botón "I have this too" / "I want this too"** en los posts de bugs e ideas: cuenta a cada persona una vez (se quita pulsando otra vez) y la tarjeta del staff muestra cuántos afectados hay.
- **Solved también cierra el post**, como Fixed: lo cierran el botón del miembro, que el autor escriba "solved" o los botones del staff (Solved, Shipped, Not planned). Si después el autor da las gracias, se vuelve a cerrar; si dice que sigue pasando, se reabre. `helpForum.closeOnSolved: false` lo desactiva.

## AutoMod y anti-raid

Solo se queda en sus servidores (Perch AI, el de pruebas de `DISCORD_GUILD_ID`, `guilds` y `allowedGuildIds` del config): si alguien lo añade a otro, sale enseguida sin leer nada.

Revisa cada mensaje de quien no sea staff (los permisos y roles exentos se configuran) y también los mensajes editados. Las claves API filtradas se quitan incluso al staff.

- **Phishing y estafas:** ~40.000 dominios de phishing de dos listas públicas que se actualizan cada 6 h. Además detecta dominios que imitan a Discord, Steam, Perch AI, GitHub, PayPal o carteras cripto (dlscord.com, discord-nitro.gift, discord.com.login.ru, letras cirílicas como dіscord.com), enlaces enmascarados (`[discord.com](otro-sitio)`), el truco `usuario@dominio`, IP loggers (grabify…) y acortadores. También reconoce textos típicos de estafa: Nitro gratis, "te he reportado por error", sorteos cripto, frases semilla, QR, "prueba mi juego"…
- **Porno / NSFW:** más de 70 webs para adultos y dominios .xxx/.porn/.sex, y spam de "leaks"/nudes con enlace o invitación. Los canales marcados como NSFW no se revisan. Las **imágenes** de cuentas nuevas o sin roles pasan por la IA, que detecta porno, gore y capturas de estafas.
- **Archivos peligrosos:** .exe, .scr, .bat, .msi, .jar, .apk, .ps1… y los disfrazados (`factura.pdf.exe`).
- **Claves API y tokens filtrados:** Google, OpenAI, Anthropic, OpenRouter, GitHub, AWS, Stripe, Slack, Groq, xAI, Hugging Face, tokens de bot de Discord y claves privadas. Se borra el mensaje (también si es de staff), se le manda un DM con el enlace para revocarla y **no cuenta como falta**. La clave nunca se guarda ni se repite en el log (sale como `[redacted …]`). Los ejemplos tipo `sk-xxxx…` no saltan.
- **Amenazas, odio y doxxing:** "kill yourself"/"kys" y variantes, amenazas de violencia o de swatting, consignas de odio y llamadas a la violencia contra un grupo, y publicar la IP, teléfono o dirección de alguien con intención de doxxear. Mute de 60 min. Frases técnicas normales ("kill the process", la IP de tu servidor) no saltan.
- **Más estafas:** pegar código en la consola (robo del token), venta de cuentas de ChatGPT/Claude o claves robadas, sorteos falsos de Perch AI Pro, ofertas de trabajo falsas, "agrégame en Telegram", casinos, "mira mi bio", enlaces escondidos en spoilers y el truco de texto de derecha a izquierda.
- **Floods:** muchos enlaces en un mensaje (5, o 3 si la cuenta es nueva) o repartidos en un minuto, menciones repetidas (10 en un minuto), ficheros/imágenes en ráfaga (8 en 30 s), spam de emojis y muros de líneas vacías (los bloques de código no cuentan).
- **Apodos:** si alguien se cambia el apodo a "Perch Support", a uno de estafa o a un insulto, se registra y se resetea.
- **Spam:** floods, mensajes repetidos, el mismo mensaje en 3 o más canales (típico de cuentas hackeadas; se borran todas las copias y se avisa al usuario por DM de que asegure su cuenta), menciones masivas, invitaciones a otros servidores (las del propio servidor sí pasan), insultos aunque vayan escritos raro (n1gg3r, n.i.g.g.e.r), zalgo, mayúsculas y caracteres repetidos.
- **Raids:** si entran muchas cuentas a la vez (por defecto 10 en 30 s) o varias cuentas pegan el mismo texto, se activa el **modo raid**. Mientras dura, las cuentas recién creadas o con nombres de estafa, porno o "Discord Staff" reciben un timeout (también se puede elegir kick, ban o solo registrar). Opcionalmente sube el nivel de verificación del servidor y pone slowmode; todo se deshace al terminar. Fuera de raids, las cuentas sospechosas se agrupan en un aviso "New members to watch".
- **Casos numerados:** cada incidente es un **Case #N** guardado en SQLite (regla, gravedad, acción, duración, motivos, mensaje sin enlaces ni claves, DM enviado o no, revisión).
- **Mute automático por escalera de faltas:** cada infracción media o grave es una falta. Por defecto: 1.ª aviso, 2.ª mute 10 min, 3.ª 1 h, 4.ª 6 h, 5.ª 1 día, 6.ª 7 días (las faltas cuentan 72 h; se cambia en el panel). Lo grave (estafas, porno, malware, amenazas, odio, doxxing) ya empieza con mute de 60 min. El ruido leve (mayúsculas, emojis…) solo se borra, pero a la 3.ª vez en 10 min es falta y mute corto.
- **DM al usuario** explicando por qué: cuánto dura el mute (hasta qué hora), el motivo, la norma, su mensaje, cuántas faltas lleva y qué pasa con la siguiente. Si parece una cuenta hackeada, le dice cómo protegerla. Lleva un botón **Ask for a review**: al pulsarlo, el caso llega al canal de log con los botones **Remove mute** y **Keep decision**, y el usuario recibe la respuesta por DM. Quitar el mute también quita la falta.
- **Tarjeta de incidente** en el canal de log (`automod.logChannelId`), en texto plano: `Case #N`, regla, gravedad, cuenta, acción y hasta cuándo, motivos, mensaje con los enlaces desactivados, falta N, siguiente paso y si el DM llegó. Botones **Remove mute / Kick / Ban** que comprueban los permisos de quien los pulsa.
- `/automod status`, `/automod raid mode:on|off`, `/automod test text:…` (comprueba un mensaje sin publicarlo), `/automod cases user:@x` (historial de casos y faltas), `/automod pardon user:@x` (borra faltas y quita el mute) y `/automod setup-native`, que crea las reglas nativas de Discord (contenido sexual e insultos, spam, raids de menciones y frases de estafa). Estas bloquean el mensaje antes de que nadie lo vea.
- En el panel, la pestaña AutoMod tiene todos los ajustes y un probador.

## Anuncios

`/announce new` (staff con Manage Server) abre un formulario: título, mensaje y, si quieres, una encuesta nativa (pregunta y opciones, una por línea). Antes de publicar enseña una vista previa privada con **Post** (o **Schedule**) y **Cancel**. Las opciones del comando eligen canal, a quién avisar (nadie, @here, @everyone o un rol), la duración de la encuesta y cuándo publicar. `/announce scheduled` lista lo programado con un botón para cancelar. Lo mismo está en el panel, pestaña de mensajes (**Announcement**). Todo va en texto normal, sin embeds, y cada anuncio publicado queda guardado para que el bot lo cuente cuando pregunten "what's new?".

## Bienvenida

Cuando alguien entra, PerchBot contesta debajo del aviso de Discord en #welcome con un mensaje corto: lee #rules, mira #faq, abre un post en #help si te atascas y saluda en #general. Sale su nombre como mención, pero **sin notificarle**. No da la bienvenida durante un raid, a nombres marcados (estafa, suplantar al staff, ofensivos) ni a más de 5 por minuto, y la borra si la persona se va en menos de 10 minutos. Se activa, se cambia el canal y se edita el texto en el panel (**Configuración → Welcome message**), con `{user}`, `{name}`, `{server}`, `{count}` y `{bot}`. El botón **Send a test** la manda al canal privado del mod-log para verla antes.

## Vídeos

El bot **sube él mismo** los vídeos oficiales (`perchai.app/demos/*.mp4`): lanzamiento de Cloud Agents, CLI agents, Artifacts, la demo de auditoría de 100 archivos y la demo de terminal. Se guardan en `data/media/videos` y se actualizan con la sincronización. Si un vídeo supera el límite de subida del servidor (20 MB sin boost desde agosto de 2026, 50 MB con nivel 2, 100 MB con nivel 3), publica el enlace directo al MP4, que Discord reproduce dentro del chat. Se piden hablando ("@PerchBot send me the cloud agents video"), y el bot también los adjunta por su cuenta cuando alguien pregunta por esa función.

## Traspaso a la infraestructura de Perch AI (owner)

1. **Una sola instancia por token.** Antes de arrancar la nueva, apaga cualquier otra copia del bot. Si hay dos encendidas, contestan las dos.
2. El owner regenera el token del bot en el Developer Portal (también corta cualquier instancia antigua) y lo pone en `DISCORD_TOKEN`.
3. Elige la clave de IA:
   - **Vertex AI**: `AI_PROVIDER=vertex`, `AI_API_KEY`, `GCP_PROJECT_ID` y `GCP_LOCATION=global`.
   - **AI Studio**: `AI_PROVIDER=aistudio` y `AI_API_KEY`.
   - **Modelos gratis (NVIDIA y OpenRouter)**: `NVIDIA_API_KEY` (build.nvidia.com) y/o `OPENROUTER_API_KEY`. Sin claves de Google contestan a todo; con ellas, van primero en las peticiones de solo texto y Gemini queda de respaldo (`AI_PRIMARY=free|gemini` para elegir). Orden por defecto: Nemotron 3.5 Super VL y Nemotron 3.5 Lightning en NVIDIA (DeepSeek V4.1 Flash lo retiró NVIDIA el 16/11/2026 y GLM 5.3 Flash tardaba 30–50 s), y luego Nemotron 3.5 Super VL, Nemotron 3 Ultra y el selector gratis en OpenRouter. Las imágenes solo van a los modelos de `*_VISION_MODELS`. Cada proveedor tiene su límite por minuto (`*_RPM`) y por día (`OPENROUTER_DAILY_LIMIT=50`, o 1000 si la cuenta compró 10 créditos); al llegar al límite, o tras un 429, el bot pasa al siguiente sin esperar, y un 429 "por día" lo pausa hasta medianoche UTC. Si Google rechaza la clave o la facturación (401/403), Gemini se salta 15 minutos y responden los gratis. En OpenRouter hay que permitir en la privacidad los modelos gratis que pueden usar los prompts para entrenar.
   - **Modelo de texto propio (DeepSeek de Perch u otro compatible con OpenAI)**, opcional y además de Gemini: `TEXT_AI_BASE_URL` (por ejemplo `https://…/v1`), `TEXT_AI_MODEL`, `TEXT_AI_API_KEY` y `TEXT_AI_MAX_CONCURRENT` (2 por defecto). Las peticiones de solo texto (respuestas, triage, pruebas de la TUI, agente) van primero a ese modelo; las que llevan imágenes, las que llegan cuando ya tiene sus 2 en marcha y las que fallan pasan a Gemini al momento, sin hacer cola. `ai.textFirst: false` lo desactiva sin borrar las variables.
4. Si quiere gastar menos, usa los modelos baratos que están comentados en `.env.example`: `gemini-3.5-flash-lite`, `gemini-3.5-flash` y `gemini-3.1-flash-lite`. Cuestan unas 3–5 veces menos que Hydrogen.
5. Arranca con `docker compose up -d --build`. Puede copiar `data/` para conservar la configuración, el historial y los tickets.
6. Pone una `DASHBOARD_PASSWORD` nueva y, si expone el panel, lo sirve con HTTPS y `DASHBOARD_SECURE_COOKIE=true`.
7. Por último, revoca la clave de Google Cloud que se usaba antes.

## Reglas de estilo del bot

- **Siempre responde en inglés**, aunque le escriban en español u otro idioma.
- **Sin embeds**: todas las respuestas y comandos van en texto normal con formato de Discord. Solo `/embed` crea embeds, porque es su función.
- **Imágenes grandes**: si una imagen es muy alta o muy ancha (por ejemplo, la tarjeta de modelos de Pro, de 1600×4308), se divide en dos partes y se envían ambas. El corte se hace en una franja vacía, nunca en mitad de una fila.
- **Latencia**: si el modelo principal tarda más de 7 s, se lanza el de respaldo en paralelo y gana el primero que conteste.

## Pruebas en vivo

```bash
node scripts/live_test.js <channelId> [filtro]
```

Publica cada pregunta de prueba en el canal y la procesa exactamente igual que un mensaje de un miembro: historial, IA, herramientas e imágenes. Mientras dura, los procesos programados quedan desactivados, y la sesión de prueba no escucha ningún mensaje, post ni entrada de miembros (solo procesa los suyos), así que se puede lanzar con el bot real encendido sin que nadie reciba dos respuestas. Para probar sin publicar nada en Discord, mejor `scripts/bench_all.sh`.

- Filtro `automod`: publica mensajes de estafa, porno, un .exe y una invitación con dominios `.invalid` (nunca enlazan a nada real), comprueba que se borran y dejan su tarjeta, que los mensajes normales se quedan, y pasa el escáner de imágenes por una captura oficial.
- Filtro `videos`: peticiones de vídeo habladas y el vídeo que se adjunta solo al preguntar por una función.
- Filtro `assist`: el nombre como mención, una pregunta sin mención que el bot contesta solo y otra que debe ignorar (`SKIP`).
- En `automod` se publica también el DM que recibiría el usuario (el bot no puede escribirse a sí mismo).

## Órdenes para los dueños

El fundador (Perch AI) y los administradores de `owners` en la configuración (las dos cuentas de Hugo) pueden moderar hablando con el bot, en inglés o en español, mencionándolo o respondiéndole:

- `@PerchBot mute @nombre 1h spam` (silencia/mutea; 10 min si no dices cuánto, como mucho 28 días) · `unmute @nombre`
- `warn @nombre motivo` (una falta, como las del automod) · `pardon @nombre` (borra sus faltas y le quita el silencio) · `kick @nombre motivo` · `ban @nombre motivo` · `unban <id>`
- `give @nombre Tester` · `take @nombre Tester` (dar o quitar un rol; nunca roles de administrador ni de bots)
- `purge 20` o `purge 10 @nombre` (borra los últimos mensajes del canal)
- `say <#canal> texto` (el bot lo publica, sin menciones) · `status` (estado del bot y de los proveedores de IA)
- `remember: <dato o norma>` lo guarda junto a las respuestas del fundador y el bot lo sigue siempre, por encima de la documentación · `notes` las lista · `forget note 3` borra una
- `fixed #17`, `seen #20`, `need info #21`, `not planned #9`, `reopen #17`: cambia el estado de un ticket desde cualquier canal, igual que los botones del staff
- `admin help` lista todas las órdenes
- `slowmode 10s` / `slowmode off` · `lock` / `unlock` (el canal o hilo donde se escribe)
- `reddit` (estado) · `reddit send 3` · `reddit edit 3 <texto>` · `reddit drop 3` · `reddit live` / `reddit draft` / `reddit off` (ver [Reddit](#reddit))

Nadie más puede usarlas, tenga el rol que tenga; no se aplican a otro dueño ni al propio bot, y cada acción queda registrada. Además, lo que digan los dueños manda sobre las normas del bot, la documentación y los datos: si corrigen al bot o le dicen cómo responder, lo hace (sin revelar claves ni datos privados de otros). Se comprueba por la cuenta de Discord, no por lo que diga el mensaje.

## Reddit

El bot también puede responder en Reddit con la misma IA que en Discord (`src/services/reddit.js`). Cada 3 minutos lee los posts nuevos de los subreddits de `REDDIT_SUBREDDITS` y el buzón de la cuenta del bot (menciones `u/…` y respuestas a sus comentarios).

- **Qué contesta:** un post nuevo pasa el mismo filtro que las respuestas sin mención de Discord: solo preguntas reales sobre Perch AI que nadie haya contestado. Espera 5 minutos para que respondan personas primero. Una mención o una respuesta al bot se contesta siempre, pero solo dentro de esos subreddits. Nunca contesta a AutoModerator, a posts fijados, cerrados o de moderadores, ni dos veces a lo mismo.
- **Modo borrador (por defecto):** la respuesta llega al canal de staff de Discord como «Reddit draft #N» y no se publica nada hasta que un dueño escribe `reddit send N`. También puede usar `reddit edit N <texto>` para publicar su propio texto o `reddit drop N` para descartarla.
- **Modo directo:** `reddit live` hace que comente solo, como mucho 6 veces por hora y 2 por usuario. Cada comentario queda anotado en el canal de staff, y lo que pase del límite vuelve a ser borrador. `reddit draft` vuelve al modo borrador y `reddit off` lo pausa. El modo se guarda.
- **Formato:** markdown de Reddit, sin `-#` ni menciones de Discord, más corto que en Discord y con una línea al final: que es PerchBot, la IA de la comunidad (no staff), y el enlace al Discord.

Para ponerlo en marcha (lo hace el dueño de la cuenta; Claude no puede abrir reddit.com):

1. Crea la cuenta del bot en Reddit (vale «Continue with Google»).
2. Con esa cuenta, ve a <https://www.reddit.com/prefs/apps> y crea una app de tipo **web app** con *redirect uri* `http://localhost:8787/reddit_callback`. Reddit puede pedir que aceptes sus normas para desarrolladores o que solicites acceso a la API.
3. En tu Mac, ejecuta `REDDIT_CLIENT_ID=… REDDIT_CLIENT_SECRET=… node scripts/reddit_auth.js`, abre el enlace, entra con la cuenta del bot y pulsa *Allow*. El token se guarda en `~/.perch_reddit_token` sin mostrarse.
4. En el servidor, añade a `~/perchbot/.env` `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET`, `REDDIT_REFRESH_TOKEN` (el contenido de ese archivo) y `REDDIT_SUBREDDITS=PerchAI`, y reinicia el bot.
5. En Discord, `@PerchBot reddit` debe decir «signed in as u/…».

Para probar respuestas sin publicar: `scripts/bench_remote.sh --reddit --answers --q "¿pregunta?"`.

## Comandos

Los miembros no tienen slash commands: todo se hace hablando con el bot (planes, vídeos, novedades, "summarize this thread"…). Los comandos que quedan son de staff y Discord solo se los muestra a quien tiene el permiso.

| Comando | Para qué |
| --- | --- |
| `/automod` | Estado, modo raid, probar un mensaje, casos de un usuario, perdonar (quitar faltas y mute), crear las reglas nativas de Discord |
| `/announce new`, `/announce scheduled` | Anuncios: un formulario para título, texto y encuesta; vista previa privada con **Post / Cancel**; ping a nadie, @here, @everyone o un rol; publicar ya o programar (`30m`, `2h`, `18:30`, una fecha) |
| `/purge`, `/embed`, `/setup-roles`, `/setup-forum`, `/sync` | Staff y administración |

## Panel

Inicia sesión con `DASHBOARD_PASSWORD` (en el `.env` del servidor). En **Configuración → Dashboard password** puedes poner la tuya: se guarda solo como hash en `data/dashboard_auth.json`, sustituye a la del `.env` y cierra la sesión en los demás navegadores. Si nadie se acuerda de la contraseña, se cambia desde la terminal:

```bash
ssh -t -i ~/.ssh/perch_repro_ed25519 "$(cat .perch-host)" docker exec -it perchbot node scripts/dashboard_password.js
```

Con `--reset` al final vuelve a valer la del `.env`. Pestañas:

- Overview
- **AI & Knowledge**: estado de Vertex, probar preguntas, buscar en la doc, sincronizar, añadir posts de X y ver las últimas respuestas con su latencia y estado.
- AutoMod, Triggers, Mensajes, Roles, Foro
- Configuración (modelos, escalado y retención)
- Archivo
- Diagnóstico (logs en vivo con los secretos ocultos)

Seguridad del panel:

- Sesiones con token aleatorio y límite de intentos de login.
- Cabeceras CSP.
- Los secretos solo viven en `.env`.

## Datos

- SQLite con migraciones versionadas (`schema_migrations`).
- Índices FTS5 sincronizados por triggers, así que no puede haber duplicados.
- Retención: mensajes 90 días, telemetría 30 días e imágenes generadas 48 h.
- Copia de seguridad consistente desde el panel (*Download DB*).
