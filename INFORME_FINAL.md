# Informe Final — Laboratorio de Desarrollo de Software

**Proyecto:** MuseoGo – Exploradores del Museo
**Versión:** v0.4.0 (release en GitHub con notas de corrección)
**Base:** informe de pruebas v0.3 (61 casos) y documento de recomendaciones, contrastados con el **Backlog v7** ("Backlog + Sprint Board (7)", incluido en el repositorio).

## 1. Recomendaciones aplicadas

### Seguridad

- **S1 — Autenticación del backend:** login de administrador devuelve un JWT firmado (`jsonwebtoken`, vencimiento 7 días); la app lo guarda con `expo-secure-store` y lo envía como `Authorization: Bearer <token>`. Middleware `requireAdmin` en todos los POST/PUT/DELETE de caminos (incl. duplicar), objetos, misiones, insignias y `PUT /api/config`.
- **S2 — Contraseña de administrador:** cambiada en la base, eliminada del README y del seed; `prisma/seed.ts` la lee de la variable de entorno `ADMIN_PASSWORD`.
- **S3 — Suplantación por alias:** al registrar un alias se emite un JWT propio del visitante (también en SecureStore); alias duplicado desde otro dispositivo → 409; comparación sin distinción de mayúsculas. El servidor identifica al visitante desde el token.
- **S4 — Respuestas correctas en rutas públicas:** `GET /api/misiones` y `GET /api/misiones/:id` usan un `select` explícito de Prisma que excluye `respuestaCorrecta` (también dentro del detalle público de camino). Ese campo solo se expone en `GET /api/misiones/:id/admin` (protegida, para el panel).
- **S5 — Fotos en Storage:** las subidas se autorizan desde el backend con URL firmada (`createSignedUploadUrl` con clave secreta del servidor, solo en el servidor) y el borrado de fotos también pasa por el backend con sesión de administrador. La app ya no sube directo con la clave publicable.
- **S6 — Datos tomados del cuerpo:** el `visitanteId` y el anfitrión de sala salen del token; el uso de pista se registra en el servidor (`POST /api/misiones/:id/pista`, tabla `PistaUsada`) y la evaluación lee el descuento de ahí, no del pedido.
- **S7 — GET que escribe:** `GET .../resultados` es de solo lectura; la escritura pasa a `POST .../finalizar`, que verifica que todas las misiones tengan intento (de la vuelta/recorrido actual) antes de marcar completado y otorgar insignias.
- **S8 — CORS:** restringido a clientes sin origen (apps móviles), `localhost` y redes locales de desarrollo.

### Funcionamiento

- **Ping con consulta a la base (hallazgo 2):** `/api/ping` ejecuta `SELECT 1` y devuelve 503 si la base no responde; el workflow de keep-alive despierta también Supabase, no solo Render.
- **F1/A2 — Mensajes de login:** diferenciados 401 / error de red / 5xx en ambos ingresos, con aviso *"Despertando el museo…"* tras 3 s (hallazgo 12, ingreso lento).
- **F2:** corregido el typo `nonbre` del backend.
- **F3:** QR, trivia y Curador muestran mensaje ante error de red conservando la respuesta (el QR conserva el código escaneado, la trivia la opción, el Curador restaura el texto y no consume el intento).
- **F4/T6 — Trivia:** el primer fallo ya no revela la respuesta; hay segundo intento al 50% con pista ofrecida tras el error (VIS07).
- **T9/IA-2 — Respuesta abierta:** aviso de 2 intentos, devolución visible con *"Mejorar mi respuesta"* / *"Quedarme con estos puntos"*, y umbral de aprobación aplicado en el servidor.
- **A12/A13 — Validación:** puntos y duración enteros > 0 en servidor (única defensa real) y en los formularios; los caminos nuevos se crean **inactivos** y no pueden activarse sin misiones.
- **A19/M2 — Borrado en cascada:** `onDelete: Restrict` en `Mision.objeto`, `IntentoMision.mision` y `CaminoCompletado.camino`; el backend rechaza con 409 y conteo; el panel muestra qué se perdería y ofrece desactivar en su lugar (borrado lógico con el campo `activo`).
- **ADM15 (criterio "establecer"):** mensaje posterior a completar cada misión **configurable por el administrador** desde Configuración, mostrado en la pantalla de resultado.
- **Sesión y continuidad (hallazgo 10, M6):** sesión del visitante persistida (zustand-persist + SecureStore) con *"Seguir como {alias}"* al reabrir; endpoint de avance y botón *"Continuar · misión N"* en el detalle del camino.
- **Cámara (hallazgo 11):** pantalla previa al permiso ("Necesitamos tu cámara" + motivo), "Abrir ajustes" si fue denegado, encabezado *"Misión X de Y"*, vibración háptica al escanear y zoom desde 1×.
- **Textos (hallazgos 20–24):** "Sin conexión" en vez de "Error de sincronización", "¡Listo!" unificado, tildes corregidas, tono de vos consistente, ayuda de pista corregida, tipos de misión con nombre amable.

### IA del Curador

- **IA-1:** límite de uso por visitante/IP (`express-rate-limit`) y manejo del 429 en la app; tope de intentos por la UI.
- **IA-2:** `AI_UMBRAL_APROBACION` aplicado en el servidor; regla 7 del prompt reescrita (ya no bloquea la mejora).
- **IA-3:** un solo estado devuelto por el servidor (`CORRECTO/PARCIAL/INCORRECTO`); la app lo muestra tal cual.
- **IA-4:** `reasoning_effort: "low"` + 1000 tokens; respaldo sin IA logueado; modelo `gpt-oss-20b` comparado contra el 120b con el dataset de pruebas (mismo resultado 15/15, ~40% más rápido).
- **IA-5:** mensajes honestos del respaldo (sin promesas de revisión inexistentes).
- **IA-6:** los puntos los calcula el servidor y los devuelve en la respuesta; el resumen recalcula en servidor.
- **IA-7:** dataset de 15 casos reales con rangos esperados (`pnpm probar-ia`, falla con exit 1 fuera de rango).
- **IA-8:** timeout de la app (~20 s con `AbortController`, restaura el texto) y del cliente Groq (10 s × 1 reintento).
- **IA-9:** trazabilidad por intento: `modeloIA`, `versionPrompt`, `latenciaMs`.
- **IA-10:** aviso de evaluación por IA en el ingreso + `PRIVACY.md` en el repo.

### Modelo de datos

- **M1 — Recorrido:** tabla `Recorrido` (visitante, camino, sala opcional, estado, inicio/fin) y `recorridoId` en cada intento nuevo. Avance, resultados y ranking de sala leen del recorrido cuando existe (con respaldo por ventanas para el historial anterior a la migración). Al finalizar, el recorrido se cierra.
- **M3 — Tipos/estados:** enums de Prisma `TipoMision`, `EstadoSala` y `TipoInsignia` en la base; validación `ON/OFF` para `MULTIJUGADOR`. La tabla de configuración sigue siendo clave-valor de texto porque guarda valores heterogéneos (booleanos y el mensaje libre de ADM15).
- **M4 — Opciones como Json:** columna `opciones` convertida a `JSONB`; el orden se mezcla al mostrar y se rotula A/B/C. (La convención del formulario "la A es la correcta" se mantiene como dato de carga.)
- **M5:** resuelto (= S7). **M6:** resuelto (= avance/continuar). **M7:** `@@unique([caminoId, orden])`. **M8:** migraciones con `migrate deploy` también en el build de Render.
- **M9 / ADM03 / ADM04:** dificultad elegible por el administrador y efectivamente usada por la API (con cálculo automático como respaldo).
- **M10 — Regla de repetición definida:** dentro de la misión manda la última respuesta; entre vueltas completas del camino se conserva el **mejor total** guardado (repetir con pista nunca baja el puntaje del camino).

### Diseño y usabilidad

Sistema visual propio (paleta noche/acción/llama, Fredoka y Nunito cargadas, sin violeta), ícono y splash propios (la plantilla de Expo eliminada), nombre `MuseoGo`, tarjetas ordenadas (jugables → completados → bloqueados) con chip de puntos, estado por misión en el detalle, festejo con confeti y barra de avance en resultados, botón directo al camino desbloqueado, nivel eliminado por cosmético (ver §3), insignias por ganar en Mi progreso con tiempo real del recorrido, PIN en casillas con compartir/QR y podio en la sala finalizada, accesibilidad en switches y botones de borrar, `StatusBar` legible y orientación vertical documentada como decisión en el README.

### GitHub / proceso

- **G1:** README sin credenciales y con guía de desarrollo local (requisitos, `.env`, migraciones, seed, Expo).
- **G2:** limpieza del repo (fuera las carpetas de asistentes de IA y los restos de la plantilla; `LICENSE` propia).
- **G3:** CI en cada push/PR (`tsc --noEmit` en backend y app) — con los arreglos que la primera corrida destapó (`expo-env.d.ts` en checkout limpio, versión de pnpm explícita).
- **G5:** versión de la app sincronizada en `0.4.0` para el release.
- **TR1/TR2 (Trello):** actualización del tablero alineada al backlog v7 — ver §3 y §4.

## 2. Ideas elegidas e implementadas (3 de la sección "Ideas")

1. **Escuchar la consigna** (`expo-speech`): botón de lectura en voz alta de la consigna de cada misión y de la devolución del Curador (accesibilidad / baja visión y primeros lectores). Se corta al cambiar de misión o salir.
2. **Estadísticas para el museo:** sección en el panel de administración (con datos reales de `IntentoMision`): puntaje promedio, misiones con más fallos (cantidad y % sobre el total) y caminos más completados.
3. **QRs imprimibles en lote:** desde el detalle de un camino, un PDF descargable/imprimible con un QR grande por objeto (nombre, misión asociada y código), generado con HTML + `expo-print`, listo para pegar junto a cada pieza.

Descartadas: charla libre con RAG (no está en el backlog vigente, ver §3), modo escuela y plano del museo (alcance mayor: nuevas entidades/datos de coordenadas), funcionamiento offline con cola (complejo y riesgoso sobre el diseño de intentos actual), idiomas (barrido i18n completo) y vista previa del admin jugando (exige excluir intentos de las estadísticas).

## 3. Recomendaciones consideradas incorrectas (no aplicadas, con justificación)

La diferencia central es de **versión del backlog**: el informe evaluó contra la exportación de Trello, que conserva criterios de la primera idea del proyecto (un chatbot con RAG). El backlog vigente (v7, incluido en el repo) ya había cambiado esas definiciones:

- **IA02 / embeddings / RAG:** la historia **fue eliminada** del backlog v7; su texto ("procesar las respuestas abiertas considerando el contexto histórico del objeto") se fusionó en la nueva IA01, y eso ya ocurre en cada evaluación (el contexto completo del objeto va en el prompt). Los embeddings solo aparecían en el título de la épica ("Curador IA (RAG)") y en un criterio de Trello. Con el volumen de objetos del museo (decenas), el contexto completo es suficiente y más simple; el propio informe lo reconoce.
- **VIS14 como chat libre:** el texto vigente dice *"responder la consigna de una misión de Explicación y recibir la evaluación del Curador IA"*, que es lo implementado. El chat libre era VIS15 en el tablero, reemplazada durante el desarrollo cuando el diseño cambió de chatbot a misiones evaluadas.
- **IA01 como interruptor on/off:** el criterio de Trello pedía una opción de encendido; el texto vigente pide que las misiones "se evalúen automáticamente considerando el contexto histórico". Se había implementado el interruptor desde la lectura de Trello y se **revirtió** al contrastar con el backlog v7.
- **ADM01 "crear mi usuario":** eliminado del enunciado vigente (*"iniciar sesión con mi usuario y acceder al panel"*), cumplido con el login.
- **ADM03 imagen del camino:** el enunciado vigente pide solo nombre, descripción y duración; la imagen de portada se había implementado desde M9 de la versión anterior y se retiró de la UI al contrastar.
- **Nivel de explorador** (maqueta de Mi progreso): se había implementado como puntos÷100 sin premio ni desbloqueo asociado; se eliminó por cosmético y sin función de juego.
- **Enums completos para `Configuracion.valor` y tabla `OpcionTrivia`:** no se aplicaron por decisión técnica documentada: la primera es una tabla clave-valor con valores heterogéneos (booleanos y texto libre) y la segunda, con el volumen actual, el `JSONB` alcanza; ambas quedan acotadas con validación en el servidor.

## 4. Tablero (Trello) — actualización realizada junto con esta versión

- **IA01:** criterios reescritos al texto v7 (evaluación automática con contexto) → tildados. Comentario de aclaración de versión.
- **IA02:** tarjeta **archivada** con comentario (historia eliminada del backlog v7, fusionada en IA01).
- **VIS14:** título/criterios reescritos a misión de Explicación evaluada → tildados. Comentario sobre VIS15 y el cambio de diseño.
- **ADM01:** fuera el criterio de crear usuario → iniciar sesión tildado.
- **ADM03:** fuera el criterio de imagen → nombre/descripción/duración tildados.
- **ADM04:** criterio corregido a "establecer el nivel de dificultad" → tildado.
- **ADM11:** tildado "puede cambiar el orden" (flechas en la edición).
- **ADM15:** queda documentada en esta entrega como cumplida en su lectura configurable (mensaje establecido por el administrador).
- **BUGS/MEJORAS:** tarjetas por hallazgo (S1, S2, S3, S4, S5, S7, IA-1…, A12/A13, A19, F1, T6, T9, M7…) con estado y dónde se verificó cada corrección.
- **DOCUMENTACIÓN:** enlace al backlog v7 incluido en el repo.

## 5. Verificación de esta versión

- `tsc --noEmit` limpio en backend y app; CI verde en GitHub.
- E2E del backend (`pnpm test:e2e`): login, registro con token, validaciones, caminos inactivos/activación, desbloqueo, evaluación con pista registrada en servidor, GET sin efecto de escritura, finalizar por POST y penalización.
- Dataset de IA 15/15 dentro de rango en ambos modelos comparados (120b y 20b).
- Pruebas manuales en dispositivo: flujo de visitante completo, panel admin, multijugador entre dos sesiones y generación del PDF de QRs.
