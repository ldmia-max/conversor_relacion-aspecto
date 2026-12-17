// Relaciones de aspecto reconocidas (ancho / alto) y tamaño final para "Redimensionar".
const FORMATOS = {
  '1:1': { valor: 1, ancho: 1080, alto: 1080 },
  '9:16': { valor: 9 / 16, ancho: 1080, alto: 1920 },
  '16:9': { valor: 16 / 9, ancho: 1920, alto: 1080 },
};
const TOLERANCIA = 0.02; // ±2 %
const MAX_MB = 20;

const $ = (id) => document.getElementById(id);
let conversiones = []; // ["1:1>9:16", "9:16>1:1", ...] según prompts.txt
let actual = null;     // { base64, nombre, de }

// --- Inicio ---------------------------------------------------------------
init();
async function init() {
  conversiones = await (await fetch('/api/conversiones')).json();
  const historial = await (await fetch('/api/historial')).json();
  historial.forEach((e) => $('historial').append(tarjeta(e)));
  actualizarVacio();
}

// --- Selección de archivo -----------------------------------------------
$('archivo').addEventListener('change', (e) => cargar(e.target.files[0]));
$('zona').addEventListener('dragover', (e) => { e.preventDefault(); $('zona').classList.add('sobre'); });
$('zona').addEventListener('dragleave', () => $('zona').classList.remove('sobre'));
$('zona').addEventListener('drop', (e) => {
  e.preventDefault();
  $('zona').classList.remove('sobre');
  cargar(e.dataTransfer.files[0]);
});

async function cargar(archivo) {
  mostrarError('');
  $('detalle').hidden = true;
  actual = null;
  if (!archivo) return;
  if (!/\.(jpe?g|png)$/i.test(archivo.name)) return mostrarError('Solo se admiten archivos .jpg o .png');
  if (archivo.size > MAX_MB * 1024 * 1024) return mostrarError(`La imagen supera ${MAX_MB} MB`);

  const url = URL.createObjectURL(archivo);
  const img = await cargarImagen(url);
  $('vista').src = url;
  $('vista').hidden = false;
  $('zona-texto').hidden = true;

  const de = detectar(img.naturalWidth / img.naturalHeight);
  if (!de) {
    return mostrarError(`Relación no soportada (${img.naturalWidth}×${img.naturalHeight}). Usa imágenes 1:1, 9:16 o 16:9.`);
  }

  const destinos = conversiones.filter((c) => c.startsWith(de + '>')).map((c) => c.split('>')[1]);
  if (!destinos.length) {
    return mostrarError(`No hay prompts en prompts.txt que empiecen con "De ${de} a …".`);
  }

  actual = { base64: await aBase64(archivo), nombre: archivo.name, de };
  $('info').textContent = `${archivo.name} · ${img.naturalWidth}×${img.naturalHeight} · formato ${de}`;
  $('destinos').innerHTML = destinos.map((a, i) => `
    <label><input type="radio" name="destino" value="${a}" ${destinos.length === 1 ? 'checked' : ''}> ${de} → ${a}</label>
  `).join('');
  $('convertir').disabled = destinos.length !== 1;
  $('detalle').hidden = false;
}

$('destinos').addEventListener('change', () => { $('convertir').disabled = false; });

function detectar(relacion) {
  return Object.keys(FORMATOS).find((k) => Math.abs(relacion / FORMATOS[k].valor - 1) <= TOLERANCIA);
}

// --- Conversión -----------------------------------------------------------
$('convertir').addEventListener('click', () => {
  const a = document.querySelector('input[name="destino"]:checked')?.value;
  if (!actual || !a) return;
  const { base64, nombre, de } = actual;
  pedir('/api/convertir', { imagen: base64, nombre, de, a }, `${nombre} · ${de} → ${a}`);
});

function regenerar(entrada) {
  pedir(`/api/regenerar/${entrada.id}`, {}, `${entrada.nombre} · ${entrada.de} → ${entrada.a}`);
}

// Muestra una tarjeta "Generando…" y la reemplaza por el resultado o el error.
async function pedir(url, cuerpo, titulo) {
  const espera = document.createElement('article');
  espera.className = 'tarjeta pendiente';
  espera.innerHTML = `<div class="cargando"><span class="giro"></span>Generando…</div><p class="titulo"></p>`;
  espera.querySelector('.titulo').textContent = titulo;
  $('historial').prepend(espera);
  actualizarVacio();

  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo),
    });
    const datos = await r.json().catch(() => ({ error: `Error ${r.status}` }));
    if (!r.ok) throw new Error(datos.error);
    espera.replaceWith(tarjeta(datos));
  } catch (err) {
    espera.classList.add('fallida');
    espera.querySelector('.cargando').textContent = err.message;
    const cerrar = document.createElement('button');
    cerrar.textContent = 'Quitar';
    cerrar.onclick = () => { espera.remove(); actualizarVacio(); };
    espera.append(cerrar);
  }
}

// --- Historial -------------------------------------------------------------
function tarjeta(e) {
  const el = document.createElement('article');
  el.className = 'tarjeta';
  const src = `/resultados/${e.archivo}`;
  const { ancho, alto } = FORMATOS[e.a] ?? {};
  el.innerHTML = `
    <img src="${src}" alt="" loading="lazy">
    <p class="titulo"></p>
    <p class="meta"></p>
    <div class="acciones">
      <button data-accion="ver">Vista previa</button>
      <a class="boton" href="${src}" download>Descargar</a>
      ${ancho ? `<button data-accion="redimensionar">Descargar ${ancho}×${alto}</button>` : ''}
      <button data-accion="regenerar">Generar nuevamente</button>
    </div>`;
  el.querySelector('.titulo').textContent = `${e.nombre} · ${e.de} → ${e.a}`;
  const img = el.querySelector('img');
  img.onload = () => {
    el.querySelector('.meta').textContent =
      `${img.naturalWidth}×${img.naturalHeight} · ${new Date(e.fecha).toLocaleString()} · ${e.modelo}`;
  };
  el.querySelector('a').download = nombreSalida(e);
  el.addEventListener('click', (ev) => {
    const accion = ev.target.dataset.accion;
    if (accion === 'ver') verModal(e);
    if (accion === 'redimensionar') redimensionar(e);
    if (accion === 'regenerar') regenerar(e);
  });
  return el;
}

function verModal(e) {
  $('modal-original').src = `/resultados/${e.original}`;
  $('modal-resultado').src = `/resultados/${e.archivo}`;
  $('modal-texto').textContent = `Resultado ${e.a}`;
  $('modal').showModal();
}
$('modal').addEventListener('click', (ev) => { if (ev.target === $('modal')) $('modal').close(); });

// Escala el resultado al tamaño exacto (recorte centrado mínimo si la proporción no es exacta).
async function redimensionar(e) {
  const { ancho, alto } = FORMATOS[e.a];
  const img = await cargarImagen(`/resultados/${e.archivo}`);
  const escala = Math.max(ancho / img.naturalWidth, alto / img.naturalHeight);
  const w = img.naturalWidth * escala;
  const h = img.naturalHeight * escala;
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, (ancho - w) / 2, (alto - h) / 2, w, h);
  const blob = await new Promise((ok) => canvas.toBlob(ok, 'image/jpeg', 0.95));
  descargar(URL.createObjectURL(blob), nombreSalida(e, `_${ancho}x${alto}`));
}

// --- Utilidades ------------------------------------------------------------
function nombreSalida(e, extra = '') {
  const base = e.nombre.replace(/\.[^.]+$/, '');
  const ext = extra ? 'jpg' : e.archivo.split('.').pop();
  return `${base}_${e.a.replace(':', 'x')}${extra}.${ext}`;
}

function descargar(url, nombre) {
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
}

function cargarImagen(src) {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.onload = () => ok(img);
    img.onerror = () => mal(new Error('No se pudo leer la imagen'));
    img.src = src;
  });
}

function aBase64(archivo) {
  return new Promise((ok) => {
    const lector = new FileReader();
    lector.onload = () => ok(lector.result.split(',')[1]);
    lector.readAsDataURL(archivo);
  });
}

function mostrarError(texto) {
  $('error').textContent = texto;
  $('error').hidden = !texto;
}

function actualizarVacio() {
  $('vacio').hidden = $('historial').children.length > 0;
}
