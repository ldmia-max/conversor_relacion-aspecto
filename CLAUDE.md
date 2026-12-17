# CLAUDE.md — Conversor de relación de aspecto

Contexto para Claude Code. Leer antes de trabajar en el proyecto.

## Objetivo

App web local que recibe un anuncio `.jpg` o `.png`, detecta su relación de aspecto (1:1, 9:16, 16:9) y lo
envía a Gemini con el prompt correspondiente de `prompts.txt`. Debe sentirse tan simple como usar la
página de Gemini: subir imagen → convertir → ver, descargar o regenerar.

## Principios (obligatorios)

- **Simplicidad ante todo.** El proyecto anterior (`../asistente_disenador_grafico`) fracasó por
  exceso de pasos y configuración (análisis de elementos, máscaras, limpieza de fondo, etc.).
  Aquí no se reintroduce nada de eso.
- **Los prompts no se tocan.** Se envían tal cual están en `prompts.txt`; desde el código no se
  añade ni se quita texto (solo se recortan espacios al inicio y al final del bloque).
- **Solo las dependencias necesarias:** `express` y `@google/genai`. Frontend en JS puro, sin
  bundlers. El `.env` se lee con `node --env-file` (sin dotenv). El redimensionado se hace con canvas
  en el navegador (sin sharp).
- **La API key nunca llega al navegador** y nunca se muestra en la terminal ni en los logs.
- **Proponer antes de añadir.** Cualquier paso, validación o configuración nueva se consulta
  con el usuario antes de implementarse.
- Solo uso local por ahora (sin despliegue, sin autenticación).

## Estructura

```
server.js          Express: sirve /public y /resultados; API de conversión
prompts.txt        Bloques "De X a Y" + texto del prompt (fuente de verdad)
public/index.html  Interfaz
public/app.js      Detección de aspecto, envío, historial, vista previa, redimensionado
public/styles.css
resultados/        historial.json, originales/ y resultados generados (no se versiona)
.env               GEMINI_API_KEY, GEMINI_IMAGE_MODEL, GEMINI_IMAGE_SIZE, PORT (no se versiona)
```

## API

- `GET  /api/conversiones`: claves disponibles en prompts.txt, p. ej. `["1:1>9:16","9:16>1:1"]`.
- `GET  /api/historial`: entradas, la más reciente primero.
- `POST /api/convertir` `{ imagen (base64), nombre, de, a }`: guarda el original, genera y añade al historial.
- `POST /api/regenerar/:id`: repite la conversión de una entrada con su mismo original.

## Decisiones tomadas (2026-12-17)

- Se envía `imageConfig.aspectRatio` igual al formato de destino; no modifica el prompt.
- Se acepta el tamaño que entrega Gemini. En la web hay un botón para descargar la imagen
  redimensionada a 1080×1920, 1080×1080 o 1920×1080 (escalado con recorte centrado mínimo).
- 16:9 es la única entrada fuera de 1:1/9:16; el usuario elige la salida en la web. Requiere los
  bloques `De 16:9 a 9:16` y/o `De 16:9 a 1:1` en prompts.txt (los escribe el usuario).
- Historial persistente en disco (`resultados/`).
- Modelo: `gemini-nano-banana-3`. `gemini-4-neon` (el que el usuario usa en la web) no genera
  imágenes por API: responde solo texto (`NO_IMAGE`) y rechaza `aspectRatio`. Alternativa probada:
  `gemini-3.1-flash-image`.
- Límite de subida 20 MB; tolerancia de detección de aspecto ±2 %.

## Convenciones

- Idioma de la interfaz, comentarios y documentación: español.
- JavaScript ES modules. Arranque: `npm install` y `npm start`.
