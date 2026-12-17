import express from 'express';
import { GoogleGenAI } from '@google/genai';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

const RAIZ = import.meta.dirname;
const PORT = process.env.PORT || 3001;
const MODELO = process.env.GEMINI_IMAGE_MODEL || 'gemini-nano-banana-3';
const TAMANO = process.env.GEMINI_IMAGE_SIZE || '';
// Carpeta de datos (historial, originales y resultados). En el servidor apunta a un volumen persistente.
const DIR_RESULTADOS = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(RAIZ, 'resultados');
const DIR_ORIGINALES = path.join(DIR_RESULTADOS, 'originales');
const HISTORIAL = path.join(DIR_RESULTADOS, 'historial.json');
const MAX_MB = 20;
// Días que se conservan las imágenes antes del borrado automático (0 = no borrar nunca).
const RETENCION_DIAS = Math.max(0, Number(process.env.RETENCION_DIAS ?? 3) || 0);
const DESARROLLO = process.argv.includes('--dev');
// Acceso con usuario y contraseña: solo se activa si ambas variables están definidas.
const USUARIO = process.env.APP_USER || '';
const CONTRASENA = process.env.APP_PASSWORD || '';

if (!process.env.GEMINI_API_KEY) {
  console.error('Falta la variable GEMINI_API_KEY (archivo .env o entorno del servidor)');
  process.exit(1);
}

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
await fs.mkdir(DIR_ORIGINALES, { recursive: true });

// --- Prompts ---------------------------------------------------------------
// Se leen en cada petición para que los cambios en prompts.txt apliquen sin reiniciar.
// Cada bloque empieza con una línea "De X a Y"; el texto del bloque se envía tal cual.
async function leerPrompts() {
  const texto = await fs.readFile(path.join(RAIZ, 'prompts.txt'), 'utf8');
  const encabezados = [...texto.matchAll(/^De\s+(\d+:\d+)\s+a\s+(\d+:\d+)[ \t]*\r?$/gm)];
  const prompts = {};
  encabezados.forEach((m, i) => {
    const inicio = m.index + m[0].length;
    const fin = i + 1 < encabezados.length ? encabezados[i + 1].index : texto.length;
    prompts[`${m[1]}>${m[2]}`] = texto.slice(inicio, fin).trim();
  });
  return prompts;
}

// --- Historial -------------------------------------------------------------
async function leerHistorial() {
  try {
    return JSON.parse(await fs.readFile(HISTORIAL, 'utf8'));
  } catch {
    return [];
  }
}

let cola = Promise.resolve(); // evita escrituras simultáneas del historial
function modificarHistorial(cambio) {
  const tarea = cola.then(async () => {
    const historial = cambio(await leerHistorial());
    await fs.writeFile(HISTORIAL, JSON.stringify(historial, null, 2));
  });
  cola = tarea.catch(() => {});
  return tarea;
}

const agregarAlHistorial = (entrada) => modificarHistorial((h) => [entrada, ...h]);

// --- Borrado automático ------------------------------------------------------
// Elimina las entradas con más de RETENCION_DIAS (resultado y original) y los archivos
// sueltos igual de antiguos que ya no usa ninguna entrada (p. ej. originales de conversiones fallidas).
async function borrarAntiguos() {
  const limite = Date.now() - RETENCION_DIAS * 24 * 60 * 60 * 1000;
  let vigentes = [];
  let borradas = 0;
  await modificarHistorial((historial) => {
    vigentes = historial.filter((e) => new Date(e.fecha).getTime() >= limite);
    borradas = historial.length - vigentes.length;
    return vigentes;
  });

  const enUso = new Set(vigentes.flatMap((e) => [e.archivo, e.original]));
  for (const carpeta of ['', 'originales']) {
    for (const nombre of await fs.readdir(path.join(DIR_RESULTADOS, carpeta))) {
      const relativo = carpeta ? `${carpeta}/${nombre}` : nombre;
      if (!/\.(jpg|png)$/.test(nombre) || enUso.has(relativo)) continue;
      const ruta = path.join(DIR_RESULTADOS, relativo);
      if ((await fs.stat(ruta)).mtimeMs < limite) await fs.rm(ruta, { force: true });
    }
  }
  if (borradas) console.log(`Borrado automático: ${borradas} ${borradas === 1 ? 'imagen' : 'imágenes'} con más de ${RETENCION_DIAS} días`);
}

if (RETENCION_DIAS > 0) {
  const borrar = () => borrarAntiguos().catch((e) => console.error('Error en el borrado automático:', e.message));
  borrar();
  setInterval(borrar, 60 * 60 * 1000); // cada hora
}

// --- Gemini ----------------------------------------------------------------
async function generar({ original, de, a }) {
  const prompts = await leerPrompts();
  const prompt = prompts[`${de}>${a}`];
  if (!prompt) throw new ErrorUsuario(`No hay prompt "De ${de} a ${a}" en prompts.txt`);

  const imagen = await fs.readFile(path.join(DIR_RESULTADOS, original));
  const respuesta = await ai.models.generateContent({
    model: MODELO,
    contents: [{
      role: 'user',
      parts: [
        { inlineData: { mimeType: original.endsWith('.png') ? 'image/png' : 'image/jpeg', data: imagen.toString('base64') } },
        { text: prompt },
      ],
    }],
    config: {
      responseModalities: ['IMAGE'],
      imageConfig: { aspectRatio: a, ...(TAMANO && { imageSize: TAMANO }) },
    },
  });

  const partes = respuesta.candidates?.[0]?.content?.parts ?? [];
  const parteImagen = partes.filter((p) => p.inlineData && !p.thought).pop();
  if (!parteImagen) {
    const motivo = respuesta.candidates?.[0]?.finishReason || 'sin motivo';
    throw new ErrorUsuario(`Gemini no devolvió imagen (${motivo}). Intenta convertir de nuevo.`);
  }

  const ext = parteImagen.inlineData.mimeType === 'image/png' ? 'png' : 'jpg';
  const id = crypto.randomUUID();
  const archivo = `${id}.${ext}`;
  await fs.writeFile(path.join(DIR_RESULTADOS, archivo), Buffer.from(parteImagen.inlineData.data, 'base64'));
  return { id, archivo };
}

class ErrorUsuario extends Error {}

// --- Servidor --------------------------------------------------------------
const app = express();

if (USUARIO && CONTRASENA) {
  // Compara resúmenes de igual longitud para no revelar datos por el tiempo de respuesta.
  const resumen = (texto) => crypto.createHash('sha256').update(texto).digest();
  const igual = (a, b) => crypto.timingSafeEqual(resumen(a), resumen(b));
  app.use((req, res, next) => {
    const [tipo, valor] = (req.headers.authorization || '').split(' ');
    const credenciales = tipo === 'Basic' && valor ? Buffer.from(valor, 'base64').toString('utf8') : '';
    const i = credenciales.indexOf(':');
    const usuarioOk = i >= 0 && igual(credenciales.slice(0, i), USUARIO);
    const contrasenaOk = i >= 0 && igual(credenciales.slice(i + 1), CONTRASENA);
    if (usuarioOk && contrasenaOk) return next();
    res.set('WWW-Authenticate', 'Basic realm="Conversor de formatos", charset="UTF-8"');
    res.status(401).send('Acceso restringido');
  });
}

app.use(express.json({ limit: `${Math.ceil(MAX_MB * 1.4)}mb` }));
app.use('/resultados', express.static(DIR_RESULTADOS));

app.get('/api/conversiones', async (req, res) => {
  res.json(Object.keys(await leerPrompts()));
});

app.get('/api/config', (req, res) => {
  res.json({ retencionDias: RETENCION_DIAS });
});

app.get('/api/historial', async (req, res) => {
  res.json(await leerHistorial());
});

app.post('/api/convertir', async (req, res) => {
  const { imagen, nombre, de, a } = req.body ?? {};
  const datos = Buffer.from(imagen ?? '', 'base64');
  const esJpg = datos[0] === 0xff && datos[1] === 0xd8;
  const esPng = datos.subarray(0, 4).toString('hex') === '89504e47';
  if (!esJpg && !esPng) throw new ErrorUsuario('El archivo no es un JPG o PNG válido');
  if (datos.length > MAX_MB * 1024 * 1024) throw new ErrorUsuario(`La imagen supera ${MAX_MB} MB`);

  const original = `originales/${crypto.randomUUID()}.${esPng ? 'png' : 'jpg'}`;
  await fs.writeFile(path.join(DIR_RESULTADOS, original), datos);

  const { id, archivo } = await generar({ original, de, a });
  const entrada = { id, fecha: new Date().toISOString(), nombre, de, a, original, archivo, modelo: MODELO };
  await agregarAlHistorial(entrada);
  res.json(entrada);
});

app.delete('/api/historial/:id', async (req, res) => {
  let eliminada;
  await modificarHistorial((historial) => {
    eliminada = historial.find((e) => e.id === req.params.id);
    return historial.filter((e) => e.id !== req.params.id);
  });
  if (!eliminada) throw new ErrorUsuario('No se encontró la imagen en el historial');

  await fs.rm(path.join(DIR_RESULTADOS, eliminada.archivo), { force: true });
  // El original solo se borra si ninguna otra entrada lo usa.
  const enUso = (await leerHistorial()).some((e) => e.original === eliminada.original);
  if (!enUso) await fs.rm(path.join(DIR_RESULTADOS, eliminada.original), { force: true });
  res.json({ ok: true });
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada' }));

// --- Interfaz (React) --------------------------------------------------------
// Desarrollo (`npm run dev`): Vite como middleware, con recarga en caliente.
// Producción (`npm start`): archivos compilados de dist/ (`npm run build`).
if (DESARROLLO) {
  const { createServer } = await import('vite');
  const vite = await createServer({ root: RAIZ, server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
} else {
  const DIST = path.join(RAIZ, 'dist');
  app.use(express.static(DIST));
  app.get('/{*ruta}', (req, res) => res.sendFile(path.join(DIST, 'index.html')));
}

app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') err = new ErrorUsuario(`La imagen supera ${MAX_MB} MB`);
  if (!(err instanceof ErrorUsuario)) console.error(err);
  const mensaje = err instanceof ErrorUsuario ? err.message : `Error al generar: ${err.message}`;
  res.status(err instanceof ErrorUsuario ? 400 : 500).json({ error: mensaje });
});

app.listen(PORT, () => {
  const modo = DESARROLLO ? 'desarrollo' : 'producción';
  const acceso = USUARIO && CONTRASENA ? 'con contraseña' : 'sin contraseña';
  console.log(`Conversor listo en http://localhost:${PORT}  (modelo: ${MODELO}, modo: ${modo}, acceso ${acceso})`);
});
