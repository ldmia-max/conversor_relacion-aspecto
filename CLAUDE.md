# CLAUDE.md — Conversor de formatos

Contexto para Claude Code. Leer antes de trabajar en el proyecto.

## Objetivo

App web que recibe un anuncio `.jpg` o `.png`, detecta su relación de aspecto (1:1, 9:16, 16:9) y lo
envía a Gemini con el prompt correspondiente de `prompts.txt`. Debe sentirse tan simple como usar la
página de Gemini: subir imagen → convertir → ver, descargar o eliminar. El proyecto irá creciendo;
próximo paso previsto: despliegue MVP en un VPS de OVH con Dokploy.

## Principios (obligatorios)

- **Simplicidad ante todo.** El proyecto anterior (`../asistente_disenador_grafico`) fracasó por
  exceso de pasos y configuración (análisis de elementos, máscaras, limpieza de fondo, etc.).
  Aquí no se reintroduce nada de eso.
- **Los prompts no se tocan.** Se envían tal cual están en `prompts.txt`; desde el código no se
  añade ni se quita texto (solo se recortan espacios al inicio y al final del bloque).
- **Solo las dependencias necesarias.** Producción: `express`, `@google/genai`, `react`, `react-dom`.
  Desarrollo: `vite`, `@vitejs/plugin-react`. CSS propio (sin Tailwind ni librerías de UI); iconos
  SVG en línea. El `.env` se lee con `node --env-file` (sin dotenv).
- **La API key nunca llega al navegador** y nunca se muestra en la terminal ni en los logs.
- **Proponer antes de añadir.** Cualquier paso, validación o configuración nueva se consulta
  con el usuario antes de implementarse.
- **`resultados/` es el trabajo real del usuario:** nunca escribir datos de prueba ahí.

## Diseño

Replica el sistema visual de https://campaigns-ads.ldm-ia.com/ (Los de Marketing), definido en
`src/estilos.css` como variables CSS:
- Colores: fondo `--paper #fff5f9`, `--pink-tint #fff0f5`, texto `--ink #160910`,
  acento `--accent #ec2b70`, `--accent-soft #ff3d86`, `--accent-deep #b00f55`.
- Tipografías (Google Fonts): Outfit para títulos, Plus Jakarta Sans para el texto.
- Componentes: `.btn` píldora (`.btn-primario` con degradado soft→deep, `.btn-fantasma`), `.card`
  blanca redondeada con sombra rosada suave, `.chip`, cabecera fija con desenfoque y logo.
- Logo y favicons en `public/`, descargados de esa misma web.

## Estructura

```
server.js            Express: API + llamada a Gemini; sirve la interfaz (Vite en dev, dist/ en prod)
prompts.txt          Bloques "De X a Y" + texto del prompt (fuente de verdad)
index.html           Entrada de Vite
vite.config.js
src/main.jsx         Monta <App/>
src/App.jsx          Estado: conversiones, historial, pendientes, vista previa, reinicio de subida
src/components/      Cabecera, Subida, Historial, Tarjeta, VistaPrevia, Iconos
src/lib/api.js       fetch al servidor
src/lib/formatos.js  Detección de aspecto, destinos según prompts.txt, utilidades
src/estilos.css      Sistema de diseño
public/              Logo y favicons
resultados/          historial.json, originales/ y resultados (no se versiona)
.env                 GEMINI_API_KEY, GEMINI_IMAGE_MODEL, GEMINI_IMAGE_SIZE, PORT (no se versiona);
                     en el servidor además APP_USER, APP_PASSWORD y DATA_DIR
Dockerfile           Compila la interfaz y ejecuta `node server.js` (sin --env-file) como usuario node
.dockerignore        Excluye .env, resultados/, node_modules/, dist/, .git
```

## Comandos

- `npm run dev`: un solo proceso en http://localhost:3001; Express monta Vite como middleware (HMR).
- `npm run build`: compila la interfaz en `dist/`.
- `npm start`: producción; Express sirve `dist/` y la API en el mismo puerto.

## API

- `GET  /api/conversiones`: claves disponibles en prompts.txt, p. ej. `["1:1>9:16","9:16>1:1"]`.
- `GET  /api/config`: `{ retencionDias }`.
- `GET  /api/historial`: entradas, la más reciente primero.
- `POST /api/convertir` `{ imagen (base64), nombre, de, a }`: guarda el original, genera y añade al historial.
- `DELETE /api/historial/:id`: borra la entrada y su resultado; el original solo si ya nadie lo usa.

## Decisiones tomadas (2026-12-17)

- Se envía `imageConfig.aspectRatio` igual al formato de destino; no modifica el prompt.
- Se acepta y se descarga el tamaño que entrega Gemini (p. ej. 1530×2720 con 2K). El botón de
  redimensionar a 1080×1920 / 1080×1080 se eliminó a pedido del usuario; un canvas lo resolvía
  sin dependencias si se vuelve a necesitar.
- Tarjetas del historial: iconos de vista previa (solo el resultado), descargar y eliminar;
  la miniatura también abre la vista previa. Sin "Generar nuevamente"; el botón de la cabecera
  "Generar nuevo anuncio" reinicia el panel de subida.
- Imagen subida: el clic abre la misma vista previa (`VistaPrevia` recibe `src` y `titulo`, sirve
  para subidas y resultados); para reemplazarla, botón "Cambiar imagen" o arrastrar otra encima.
- 16:9 es la única entrada fuera de 1:1/9:16; el usuario elige la salida en la web. Requiere los
  bloques `De 16:9 a 9:16` y/o `De 16:9 a 1:1` en prompts.txt (los escribe el usuario).
- Historial persistente en disco (`resultados/`), pero temporal: al arrancar y cada hora,
  `borrarAntiguos()` en server.js elimina las entradas con más de `RETENCION_DIAS` (por defecto 3;
  `0` desactiva) y los jpg/png sueltos igual de antiguos que ninguna entrada usa. Activo también en
  local, por decisión del usuario. La interfaz muestra el aviso con `GET /api/config`.
- Modelo: `gemini-nano-banana-3`. `gemini-4-neon` (el que el usuario usa en la web) no genera
  imágenes por API: responde solo texto (`NO_IMAGE`) y rechaza `aspectRatio`. Alternativa probada:
  `gemini-3.1-flash-image`.
- Límite de subida 20 MB; tolerancia de detección de aspecto ±2 %.
- Frontend migrado a React + Vite (se descartó Astro: la app es interactiva, no de contenido).

## Despliegue en OVH con Dokploy

Datos confirmados: el VPS ya tiene Dokploy; el repositorio estará en GitHub; dominio
`conversor.ldm-ia.com`.

Etapa 1 (código, hecha):
- `DATA_DIR` elige la carpeta de datos; por defecto `resultados/`. En la imagen vale `/app/resultados`.
- Autenticación básica HTTP en Express con `APP_USER` y `APP_PASSWORD`. Solo se activa si ambas
  existen, así que en local no se pide contraseña. Cubre toda la app, incluida `/resultados`.
- `Dockerfile` multietapa con node:24-alpine, la imagen final corre como usuario `node`, y
  `.dockerignore`. Probado en local: 401 sin credenciales, 200 con ellas, volumen con permisos de escritura.

Siguientes etapas (confirmar con el usuario antes de cada una):
2. GitHub: añadir el remoto y hacer push (el usuario da la URL; mejor repositorio privado).
3. Dokploy (lo hace el usuario en el panel, con guía): aplicación desde GitHub con tipo
   Dockerfile, variables de entorno, volumen *Volume* en `/app/resultados` (un bind mount
   pertenecería a root y el usuario `node` no podría escribir), dominio con HTTPS en el puerto 3001.
4. DNS: registro A de `conversor` apuntando a la IP del VPS; probar inicio de sesión, conversión,
   descarga y borrado.

El historial no se migra al servidor: es temporal (3 días).

## Convenciones

- Idioma de la interfaz, comentarios y documentación: español.
- JavaScript ES modules; componentes React como funciones en `.jsx`.
