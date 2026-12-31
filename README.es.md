# Vozra

[![Licencia: MIT](https://img.shields.io/badge/licencia-MIT-green.svg)](LICENSE)
![TypeScript](https://img.shields.io/badge/TypeScript-estricto-3178c6)
![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers%20%2B%20D1-f38020)

[English](README.md) · [Português](README.pt-BR.md) · **[Español](README.es.md)**

**Bot de WhatsApp para el comercio del barrio: responde precio, horario y catálogo con lo que el dueño aprobó y llama al dueño cuando hace falta.**

Para tiendas pequeñas, salones, pet shops y locales de comida rápida. No es un asistente multilingüe de turismo ni un vendedor multicanal con embudo, agenda o cobro por chat.

Vozra lee los mensajes que llegan al WhatsApp del negocio y responde usando solo las **respuestas aprobadas** por el dueño, siempre citando la fuente. Cuando la pregunta no tiene respuesta aprobada, cuando el cliente pide hablar con una persona o reclama, o cuando el presupuesto supera un monto definido, el asistente se detiene, avisa al equipo con un **resumen de la conversación** y la conversación pasa a la cola de espera. Las preguntas sin respuesta se convierten en **lagunas** agrupadas en el cuaderno, y cada laguna se convierte en una respuesta aprobada con un clic.

La interfaz está en portugués de Brasil (mercado objetivo); el código, la documentación y las pruebas están escritos para ser legibles también en inglés.

![Landing de Vozra](prints/hero-1440.png)

![Conversaciones: cola de espera y conversación abierta](prints/conversas-1440.png)

## Qué funciona hoy

- **Cuenta y multinegocio:** registro, inicio de sesión (PBKDF2 + cookie `HttpOnly`/`SameSite=Lax` (y `Secure` en https), sesión en D1), límite de intentos de inicio de sesión, recuperación de contraseña con enlace de un solo uso enviado por SMTP directo o por n8n. Cada cuenta solo ve su propio negocio.
- **Atención:** cola de espera, asumir, responder, nota interna, resolver (con confirmación), devolver al asistente, reabrir; búsqueda en el servidor por nombre, teléfono y mascota; ventana de 24 horas de WhatsApp aplicada en el panel **y** en el servidor (fuera de ella solo plantilla aprobada).
- **Motor de respuesta:** saludo → reglas de llamada → respuesta aprobada → IA restringida a las respuestas aprobadas → sin respuesta. La regla de llamada **no** genera laguna; solo la pregunta sin respuesta la genera.
- **Cuaderno de lagunas:** agrupa preguntas parecidas, cuenta clientes distintos, se convierte en respuesta aprobada o se ignora.
- **Probar al asistente:** chat de prueba por el mismo motor de WhatsApp, marcado como prueba, que no envía nada.
- **El asistente:** nombre, tono, saludo, horario, reglas de llamada y WhatsApp del equipo (recibe un resumen en cada llamada).
- **Informes y exportaciones:** calculados a partir de los eventos del período (hoy, 7 y 30 días), con CSV; menú **Exportar datos** con conversaciones, respuestas, lagunas y cobros en CSV y el **backup JSON de la cuenta** (aislado por negocio, sin contraseña, sesión ni token).
- **Plan y pago:** al contado, en cuotas de 2 a 12×, mitad ahora y pago parcial (el saldo queda registrado). Checkout Pro de Mercado Pago con `installments`, webhook con firma validada, pago releído en la API del proveedor y reembolso reflejado en el cobro. Sin `MERCADOPAGO_ACCESS_TOKEN` y `MERCADOPAGO_WEBHOOK_SECRET` la pantalla indica que el pago no está configurado. Un cobro abierto puede **cancelarse** (lo que ya se pagó sigue registrado) y un cobro con pago aprobado tiene **recibo** imprimible. Cada cobro es individual: no hay renovación automática.
- **Entrega:** el estado de cada mensaje enviado (enviado, entregado, leído, falló) se actualiza por los webhooks de WAHA y de Meta.
- **Estado del sistema:** lee del entorno lo que está configurado (WhatsApp, IA, correo, pago) y la cola.

<table>
  <tr>
    <td><img src="prints/lacunas-1440.png" alt="Cuaderno de lagunas"></td>
    <td><img src="prints/testar-1440.png" alt="Probar al asistente"></td>
  </tr>
  <tr>
    <td><img src="prints/assistente-1440.png" alt="Configuración del asistente"></td>
    <td><img src="prints/plano-1440.png" alt="Plan y pago"></td>
  </tr>
</table>

En el celular:

<img src="prints/conversas-390.png" alt="Conversaciones en el celular" width="280"> <img src="prints/conversa-390.png" alt="Conversación abierta en el celular" width="280">


## Cómo ejecutar en local

Requisitos: Node 22+ y npm. No se crea nada en Cloudflare: `wrangler dev --local` usa un D1 local.

```bash
npm ci
cp .dev.vars.example .dev.vars        # defina APP_URL=http://127.0.0.1:8789
npm run db:migrate:local              # aplica migrations/ a la D1 local
npm run dev                           # http://127.0.0.1:8789
```

Cree su cuenta en `/comecar.html`. Para ver el panel con datos ficticios (opcional, solo en la D1 local), ejecute `npm run seed:demo`: el comando muestra el correo y una contraseña sorteada en el momento, y el negocio aparece etiquetado como **Dados de demonstração** (datos de demostración).

## Configuración

En desarrollo los valores van en `.dev.vars`; en producción, `npx wrangler secret put <NOMBRE>`. Los archivos `.dev.vars.example` y `.env.example` solo tienen los nombres. Para generar secretos: `openssl rand -hex 32`.

| Variable | Cuándo | Qué es y cómo obtenerlo |
|---|---|---|
| `APP_URL` | siempre (`[vars]` en `wrangler.toml`) | URL pública, sin barra final. Se usa en los enlaces de correo y en el pago |
| `OPENROUTER_API_KEY` | para la IA | openrouter.ai → Keys. Sin ella solo valen las respuestas aprobadas con coincidencia de palabra clave |
| `OPENROUTER_MODEL` | opcional (`[vars]`) | Modelo (por defecto `inclusionai/ling-3.0-flash`) |
| `SMTP_HOST`, `SMTP_PORT` | correo por SMTP | Servidor de su proveedor de correo. `587` (STARTTLS, por defecto) o `465` (TLS). Cloudflare bloquea el puerto 25 |
| `SMTP_USER`, `SMTP_PASS` | correo por SMTP | Credencial SMTP (en Gmail, una contraseña de aplicación) |
| `SMTP_FROM` | correo por SMTP | Remitente autorizado, `direccion@dominio` o `Nombre <direccion@dominio>` |
| `N8N_EMAIL_URL` | correo por n8n | Webhook de producción del flujo `dofri-email`. Solo se usa sin `SMTP_HOST` |
| `WAHA_WEBHOOK_HMAC_KEY` | proveedor WAHA | Secreto que se genera; el mismo en el Worker y en el `.env` de docker |
| `N8N_OUTBOUND_URL` | proveedor WAHA | Webhook de producción del flujo `dofri-outbound` (envía las respuestas) |
| `N8N_OUTBOUND_SECRET` | con los flujos de n8n | Secreto que se genera; el mismo en el Worker y en el `.env` de docker |
| `META_ACCESS_TOKEN` | proveedor Meta | developers.facebook.com → su app → WhatsApp. Use un token permanente de usuario del sistema |
| `META_APP_SECRET` | proveedor Meta | Configuración de la app → Básico → Clave secreta |
| `META_VERIFY_TOKEN` | proveedor Meta | Texto que se genera y se repite al registrar el webhook |
| `META_GRAPH_VERSION` | opcional (`[vars]`) | Versión fijada de la Graph API |
| `MERCADOPAGO_ACCESS_TOKEN` | para cobrar | mercadopago.com.br/developers → Sus integraciones → Credenciales de producción |
| `MERCADOPAGO_WEBHOOK_SECRET` | para cobrar | Misma aplicación → Webhooks → firma secreta |

Solo en el `.env` de docker: `DOFRI_URL` (URL que WAHA llama; en producción, igual a `APP_URL`), `DOFRI_BUSINESS_ID` (aparece en la pantalla de conexión), `WAHA_API_KEY` (se genera), `WAHA_DASHBOARD_USERNAME` (por defecto `admin`), `WAHA_DASHBOARD_PASSWORD` (se genera) y `MAIL_FROM` (si el correo sale por n8n).

`OPENROUTER_API_BASE`, `META_API_BASE` y `MERCADOPAGO_API_BASE` existen para que las pruebas apunten a un servidor local; no las defina en producción.

**Producción, en resumen:** `APP_URL` en https (la cookie de sesión sale `Secure`), todos los proveedores solo por secrets del Worker, ninguna `*_API_BASE`, y nada de `seed:demo` (el comando se niega a ejecutarse cuando `NODE_ENV` o `DOFRI_ENV` es `production`).

## Despliegue

Requisitos: cuenta en Cloudflare (el plan Workers Paid es el indicado: el hash de contraseña supera el límite de CPU del plan gratuito) y un dominio.

```bash
npm ci && npm run check && npm test
npx wrangler login
npx wrangler d1 create dofri-db
```

1. En `wrangler.toml`, descomente `database_id` y pegue el id que mostró el comando anterior.
2. Aún en `wrangler.toml`, complete `APP_URL` y, para usar su dominio, agregue antes del primer bloque `[...]`:

   ```toml
   routes = [{ pattern = "soporte.sudominio.com", custom_domain = true }]
   ```

3. Aplique las migrations y publique:

   ```bash
   npx wrangler d1 migrations apply dofri-db --remote
   npm run build        # comprueba el paquete sin publicar
   npx wrangler deploy
   ```

4. Registre solo los secrets que se van a usar (tabla anterior), uno por uno:

   ```bash
   npx wrangler secret put OPENROUTER_API_KEY
   npx wrangler secret put SMTP_HOST
   npx wrangler secret put SMTP_PORT
   npx wrangler secret put SMTP_USER
   npx wrangler secret put SMTP_PASS
   npx wrangler secret put SMTP_FROM
   npx wrangler secret put WAHA_WEBHOOK_HMAC_KEY
   npx wrangler secret put N8N_OUTBOUND_URL
   npx wrangler secret put N8N_OUTBOUND_SECRET
   npx wrangler secret put META_ACCESS_TOKEN
   npx wrangler secret put META_APP_SECRET
   npx wrangler secret put META_VERIFY_TOKEN
   npx wrangler secret put MERCADOPAGO_ACCESS_TOKEN
   npx wrangler secret put MERCADOPAGO_WEBHOOK_SECRET
   ```

5. Cree su cuenta en `<APP_URL>/comecar.html` y pruebe "Recuperar senha" (recuperación de contraseña). Si el envío falla, la pantalla muestra error y el motivo queda en `npx wrangler tail`.

No hay cron ni cola que configurar.

### Webhooks

| Proveedor | URL | Dónde registrar | Firma verificada |
|---|---|---|---|
| WAHA | `<APP_URL>/api/webhooks/waha?negocio=<id>` | `docker-compose.yml` (ya configurado) | `X-Webhook-Hmac` (HMAC-SHA512) |
| Meta | `<APP_URL>/api/webhooks/meta` | Panel de la app → WhatsApp → Configuración, campo `messages` | `X-Hub-Signature-256` |
| Mercado Pago | `<APP_URL>/api/webhooks/mercadopago` | Sus integraciones → Webhooks, evento **Pagos** | `x-signature` |

## WhatsApp: dos proveedores

Cada negocio elige el proveedor en **A assistente → Conexão do WhatsApp** (o en el paso 2 del registro).

| | WAHA | Meta Cloud API |
|---|---|---|
| Qué es | [WAHA](https://waha.devlike.pro/docs/), gateway autoalojado que usa WhatsApp Web | API oficial de WhatsApp |
| Para conectar | leer un código QR | cuenta business verificada en Meta y número registrado |
| Riesgo | conexión **no oficial**: el número puede ser bloqueado | sin riesgo por conexión no oficial |
| Fuera de las 24 h | Vozra solo deja enviar una plantilla, que sale como texto | solo plantilla **aprobada por Meta** (`type: template`) |
| Entrada | `WAHA → Vozra` | `Meta → Vozra` |
| Salida | `Vozra → n8n → WAHA` | `Vozra → Meta` |

![Elección del proveedor de WhatsApp en el panel](prints/conexao-1440.png)

### WAHA y n8n (docker compose)

Ejecute en una VPS o máquina siempre encendida, después del despliegue y de crear la cuenta:

1. `cp .env.example .env` y complete (el identificador del negocio está en la pantalla de conexión).
2. `docker compose up -d` levanta WAHA (`127.0.0.1:3000`) y n8n (`127.0.0.1:5678`). Desde fuera de la VPS: `ssh -L 3000:127.0.0.1:3000 -L 5678:127.0.0.1:5678 usuario@vps`.
3. En n8n, importe [`n8n/dofri-outbound.json`](n8n/dofri-outbound.json) y actívelo.
4. Publique el webhook de n8n en HTTPS (proxy inverso o Cloudflare Tunnel al puerto 5678, exponiendo solo `/webhook/`) y use esa URL en `N8N_OUTBOUND_URL`: el Worker no alcanza `localhost`.
5. En el panel de WAHA (`/dashboard`), inicie la sesión `default` y lea el código QR.

Para que el correo salga por n8n en vez de SMTP directo: importe también `dofri-email.json`, cree la credencial `SMTP Dofri`, complete `MAIL_FROM` y defina `N8N_EMAIL_URL`.

En desarrollo, use `DOFRI_URL=http://host.docker.internal:8789`, ejecute `npm run dev -- --ip 0.0.0.0` y apunte `N8N_OUTBOUND_URL` a `http://localhost:5678/webhook/dofri-outbound`.

Las imágenes están fijadas en `docker-compose.yml` (motor NOWEB de WAHA, sin navegador); actualice a propósito y ejecute las pruebas. Una sesión de WAHA atiende a un negocio.

### Meta Cloud API

1. Cree la app en Meta con el producto WhatsApp y registre `META_ACCESS_TOKEN`, `META_APP_SECRET` y `META_VERIFY_TOKEN`.
2. Apunte el webhook a `<APP_URL>/api/webhooks/meta`, con el mismo token de verificación, y suscriba el campo `messages`.
3. En Vozra, elija **Meta Cloud API** e informe el `phone_number_id`.
4. Apruebe las plantillas en el panel de Meta y registre el nombre y el idioma de cada una en la misma pantalla. `{{nome}}` en el texto de Vozra corresponde a la variable `{{1}}` de la plantilla.

La D1 guarda solo lo que no es secreto. Token, app secret y token de verificación son secrets del Worker, así que **una instalación atiende una app de Meta**; cada `phone_number_id` pertenece a un único negocio.

Límites actuales: solo mensajes de texto; el aviso de llamada al número del equipo es texto libre, así que por Meta solo llega si ese número escribió en las últimas 24 horas. Los proveedores se prueban con dobles: valide con su número antes de abrir a clientes.

## Arquitectura

```
public/                páginas estáticas + JS vanilla (módulos en window.DOFRI) — servidas como assets del Worker; fuentes, íconos y marca vienen de scripts/build-assets.mjs
src/index.ts           Hono: monta las rutas y protege las páginas del panel (sin sesión → login)
src/routes/            borde HTTP: valida el cuerpo con zod y llama a los servicios
src/engine/            motor de respuesta puro (reglas, coincidencia, IA restringida) — sin acceso a base de datos
src/providers/         WAHA y Meta Cloud API tras una interfaz única
src/mail/              SMTP directo (cloudflare:sockets) o flujo de n8n
src/services/          casos de uso (conversaciones, lagunas, respuestas, informes, eventos)
src/auth/  src/billing/ sesión y contraseña · planes, cuotas, cancelación, recibo, Mercado Pago
src/services/export.ts CSV y backup JSON por negocio
src/db/schema.ts       Drizzle ORM sobre D1; migrations/ generadas por drizzle-kit
scripts/seed/          datos ficticios del seed opcional (fuera del bundle del Worker)
n8n/  docker-compose   flujos importables y stack de WAHA + n8n
```

Decisiones que conviene saber:

- **Motor sin base de datos.** `decide()` recibe texto, configuración y respuestas y devuelve una decisión. Por eso el chat de prueba y WhatsApp usan exactamente el mismo camino.
- **La IA nunca inventa.** El modelo recibe solo las respuestas aprobadas y debe devolver el `answerId` que usó; un id desconocido se convierte en "sin respuesta".
- **Laguna ≠ llamada por regla.** Una queja, un pedido de humano y un monto por encima del límite llaman al equipo sin ensuciar el cuaderno.
- **Panel y servidor aplican las mismas reglas.** La ventana de 24 horas y la confirmación de "resolver" se verifican en la API, no solo en el navegador.
- **Pago sin confiar en el cuerpo del webhook.** La firma se valida y el pago se relee en la API de Mercado Pago antes de cualquier registro; repetir el webhook no suma dos veces.
- **Pantallas sin control muerto.** Las reglas que no son configurables (una pregunta sin respuesta siempre llama al equipo; el precio solo sale de lo aprobado) aparecen como aviso, no como interruptor. `/estados.html` se convirtió en **Estado del sistema**, leído del entorno real.

## Pruebas

```bash
npm run check       # tsc --noEmit + eslint
npm test            # Vitest: unidad e integración contra una D1 en memoria (Miniflare)
npm run test:e2e    # Playwright: levanta wrangler dev --local con D1 migrada + seed y dobles de n8n, WAHA, Graph API, OpenRouter y Mercado Pago
npm run screenshots # regenera prints/, public/assets/og.png y los íconos de la PWA (npm run dev + seed:demo, con SEED_DEMO_PASSWORD igual en ambos)
npm run assets      # regenera fuentes locales, íconos Phosphor y la marca a partir de los paquetes
```

- **Vitest (112 pruebas):** proveedores WAHA y Meta (fixtures, verificación, firma, estado ignorado, texto × plantilla), motor de respuesta, llamada × laguna, ventana de 24 horas, sugerencias, búsqueda, autenticación (registro, expiración, límite de intentos, restablecimiento de contraseña por SMTP y n8n), cliente SMTP, HMAC de WAHA, estados de entrega, reembolso, cuotas y pago parcial, firma del webhook, idempotencia del registro, aislamiento entre negocios, recorrido completo por las rutas (respuesta aprobada → laguna → llamada → informe → exportación → cobro, cancelación y recibo) y guarda del seed.
- **Playwright (108 pruebas):** flujos completos (elección del proveedor, entrada por ambos webhooks, respuesta en la ventana, plantilla aprobada fuera de ella, onboarding, login, recuperación de contraseña por n8n, mensaje recibido → respuesta con fuente → llamada → asumir → responder → nota → resolver con confirmación, búsqueda, laguna → respuesta, chat de prueba, plan en cuotas y parcial con webhook) y **calidad en 1440, 1366, 768 y 390 px** en las 13 pantallas: sin error de consola, sin desplazamiento horizontal, sin petición externa, contraste AA (axe) y objetivos táctiles ≥ 44 px en celular/tableta. Las capturas de la ejecución quedan en `capturas/` (ignorada por git).
- Ninguna prueba llama a servicios externos: proveedores, IA y SMTP son servidores falsos locales.

## Licencia

[MIT](LICENSE).

## Identidad y licencias de terceros

Paleta neutra clara (fondo `#F7F7F9`, superficie `#FFFFFF`, tinta `#14161A`) con un único acento burdeos `#9E1F4E`; Instrument Sans e IBM Plex Mono (OFL) incluidas en `public/fonts/`, íconos de [Phosphor](https://phosphoricons.com) (MIT). Las licencias están junto a los archivos. Decisiones de diseño en [`docs/diferenciacao.md`](docs/diferenciacao.md).

## Ecosistema

Funciona completo por sí solo. Integración declarada, donde hay flujo real: un pedido cerrado en la conversación se convierte en lead/cliente en el hub de conversación (Ostiva) (`pedido.criado`, `lead.criado`), y un cobro pagado sale como evento firmado por el bus de webhooks (Nuncia), por ejemplo `cobranca.paga`. WhatsApp es el canal principal. Hoy el producto es conectable por la API HTTP y por los webhooks de canal/pago; el conector entre productos aún no está implementado y ninguna pantalla depende de él.
