# Conversor de formatos

Aplicación web para adaptar anuncios entre formatos **1:1**, **9:16** y **16:9** con Gemini,
usando los prompts de `prompts.txt` tal cual están escritos. Interfaz en React + Vite con el
diseño de Los de Marketing; servidor en Express.

## Requisitos

- Node.js 20.12 o superior
- Una API key de Google Gemini con acceso a un modelo de imagen

## Instalación

```bash
npm install
cp .env.example .env   # luego completa GEMINI_API_KEY
```

## Uso en local

```bash
npm run dev     # desarrollo: http://localhost:3001 con recarga automática
```

Producción (lo que se usará en el despliegue):

```bash
npm run build   # compila la interfaz en dist/
npm start       # sirve dist/ y la API en http://localhost:3001
```

## Configuración (`.env`)

| Variable             | Descripción                                                        |
|----------------------|--------------------------------------------------------------------|
| `GEMINI_API_KEY`     | API key de Google Gemini (obligatoria)                             |
| `GEMINI_IMAGE_MODEL` | Modelo de imagen. Por defecto `gemini-nano-banana-3`               |
| `GEMINI_IMAGE_SIZE`  | Tamaño de salida: `1K`, `2K` o `4K` (vacío = valor del modelo)     |
| `PORT`               | Puerto del servidor (por defecto 3001)                             |
| `APP_USER`           | Usuario de acceso. Con `APP_PASSWORD`, la app pide contraseña      |
| `APP_PASSWORD`       | Contraseña de acceso (si falta alguna de las dos, no se pide)      |
| `DATA_DIR`           | Carpeta de datos (por defecto `resultados/`)                       |
| `RETENCION_DIAS`     | Días que se conservan las imágenes (por defecto 3; `0` = no borrar) |

> `gemini-4-neon` (el modelo que se elige en la web de Gemini) es un modelo de texto en la API y
> no genera imágenes. En la web, Gemini usa por detrás un modelo de imagen de la familia Nano Banana.

## Cómo se usa

1. Sube una imagen `.jpg` o `.png` (máx. 20 MB) en formato 1:1, 9:16 o 16:9 (tolerancia ±2 %).
2. La app detecta la relación de aspecto y ofrece las conversiones disponibles en `prompts.txt`:
   - 1:1 → 9:16 y 9:16 → 1:1 se eligen automáticamente.
   - 16:9 → eliges el formato de salida.
3. Pulsa **Convertir**. El resultado aparece en el historial con iconos para:
   - **Vista previa** (también al hacer clic en la miniatura): la imagen resultante ampliada.
   - **Descargar**: la imagen tal como la entrega Gemini.
   - **Eliminar**: borra el resultado tras confirmar.
4. Para otra variante, pulsa de nuevo **Convertir**. Para empezar con otra imagen, usa
   **Generar nuevo anuncio** en la cabecera.

El historial se guarda en la carpeta `resultados/` (originales, resultados y `historial.json`),
así que se conserva al recargar o reiniciar. Es temporal: cada hora el servidor borra las imágenes
con más de 3 días (`RETENCION_DIAS`), también en local, y la interfaz lo avisa bajo el historial.

## Prompts

`prompts.txt` contiene un bloque por conversión. Cada bloque empieza con una línea de encabezado
con el formato exacto `De <origen> a <destino>`, por ejemplo:

```
De 1:1 a 9:16
<texto del prompt>

De 16:9 a 1:1
<texto del prompt>
```

El texto bajo cada encabezado se envía a Gemini sin cambios. Los cambios en el archivo se aplican
sin reiniciar el servidor. Para habilitar una conversión nueva basta con añadir su bloque.

## Despliegue (Docker / Dokploy)

La imagen se construye con el `Dockerfile` del repositorio: compila la interfaz y deja solo lo
necesario para ejecutar (`server.js`, `prompts.txt`, `dist/` y dependencias de producción). La
API key y `resultados/` nunca entran en la imagen.

Configuración en Dokploy (dominio previsto: `conversor.ldm-ia.com`):

- **Origen:** repositorio de GitHub, tipo de compilación *Dockerfile*.
- **Variables de entorno:** `GEMINI_API_KEY`, `GEMINI_IMAGE_MODEL`, `GEMINI_IMAGE_SIZE`,
  `APP_USER` y `APP_PASSWORD`. `PORT` (3001) y `DATA_DIR` (`/app/resultados`) ya vienen en la imagen.
- **Volumen:** montar un volumen persistente (tipo *Volume*) en `/app/resultados` para conservar el
  historial entre despliegues.
- **Dominio:** `conversor.ldm-ia.com`, puerto 3001, HTTPS con Let's Encrypt. El DNS necesita un
  registro A del subdominio apuntando a la IP del VPS.

`prompts.txt` va dentro de la imagen: tras cambiarlo hay que hacer commit, push y redesplegar.

Para probar la imagen en local:

```bash
docker build -t conversor .
docker run --rm -p 3001:3001 --env-file .env -v conversor-datos:/app/resultados conversor
```

## Estructura

```
server.js            Express: API, llamada a Gemini y servido de la interfaz
prompts.txt          Prompts de conversión
index.html           Entrada de Vite
src/
  App.jsx            Estado general: historial, conversiones en curso, vista previa
  components/        Cabecera, Subida, Historial, Tarjeta, VistaPrevia, Iconos
  lib/               api.js (llamadas al servidor), formatos.js (detección de aspecto)
  estilos.css        Sistema de diseño (colores, tipografías, botones, tarjetas)
public/              Logo y favicons
resultados/          Historial generado (no se versiona)
Dockerfile           Imagen para el despliegue
```
