# Conversor de relación de aspecto

Aplicación web local para adaptar anuncios entre formatos **1:1**, **9:16** y **16:9** con Gemini,
usando los prompts de `prompts.txt` tal cual están escritos.

## Requisitos

- Node.js 20.12 o superior
- Una API key de Google Gemini con acceso a un modelo de imagen

## Instalación

```bash
npm install
cp .env.example .env   # luego completa GEMINI_API_KEY
npm start
```

Abre `http://localhost:3001` en el navegador.

## Configuración (`.env`)

| Variable             | Descripción                                                        |
|----------------------|--------------------------------------------------------------------|
| `GEMINI_API_KEY`     | API key de Google Gemini (obligatoria)                             |
| `GEMINI_IMAGE_MODEL` | Modelo de imagen. Por defecto `gemini-nano-banana-3`               |
| `GEMINI_IMAGE_SIZE`  | Tamaño de salida: `1K`, `2K` o `4K` (vacío = valor del modelo)     |
| `PORT`               | Puerto del servidor local (por defecto 3001)                       |

> `gemini-4-neon` (el modelo que se elige en la web de Gemini) es un modelo de texto en la API y
> no genera imágenes. En la web, Gemini usa por detrás un modelo de imagen de la familia Nano Banana.

## Uso

1. Sube una imagen `.jpg` o `.png` (máx. 20 MB) en formato 1:1, 9:16 o 16:9 (tolerancia ±2 %).
2. La app detecta la relación de aspecto y ofrece las conversiones disponibles en `prompts.txt`:
   - 1:1 → 9:16 y 9:16 → 1:1 se eligen automáticamente.
   - 16:9 → eliges en la web el formato de salida.
3. Pulsa **Convertir**. El resultado aparece en el historial con:
   - **Vista previa** (icono de ojo o clic en la miniatura): muestra la imagen resultante ampliada.
   - **Descargar** (icono): la imagen tal como la entrega Gemini.
   - **Eliminar** (icono de papelera): borra el resultado tras confirmar.
4. Para generar otra variante, pulsa de nuevo **Convertir**. Para empezar con otra imagen, usa
   **Generar nuevo anuncio** en la parte superior.

El historial se guarda en la carpeta `resultados/` (originales, resultados y `historial.json`),
así que se conserva al recargar o reiniciar.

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

## Estructura

```
server.js        Servidor Express y llamada a Gemini
prompts.txt      Prompts de conversión
public/          Interfaz web (HTML, CSS, JS)
resultados/      Historial generado (no se versiona)
```
