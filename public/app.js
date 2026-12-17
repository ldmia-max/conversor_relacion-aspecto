// Relaciones de aspecto reconocidas (ancho / alto).
const FORMATOS = {
  '1:1': { valor: 1 },
  '9:16': { valor: 9 / 16 },
  '16:9': { valor: 16 / 9 },
};
const TOLERANCIA = 0.02; // ±2 %
const MAX_MB = 20;

const $ = (id) => document.getElementById(id);

// Iconos SVG en línea (sin librerías).
const svg = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const ICONOS = {
  ver: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  descargar: svg('<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>'),
  eliminar: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M6 6l1 14h10l1-14"/><path d="M10 11v6"/><path d="M14 11v6"/>'),
};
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

// Limpia el panel superior para subir un anuncio nuevo.
$('nuevo').addEventListener('click', () => {
  $('archivo').value = '';
  $('vista').hidden = true;
  $('vista').removeAttribute('src');
  $('zona-texto').hidden = false;
  $('detalle').hidden = true;
  mostrarError('');
  actual = null;
  window.scrollTo({ top: 0, behavior: 'smooth' });
});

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
  el.innerHTML = `
    <img src="${src}" alt="Ver vista previa" loading="lazy" data-accion="ver">
    <p class="titulo"></p>
    <p class="meta"></p>
    <div class="acciones">
      <button class="icono" data-accion="ver" title="Vista previa" aria-label="Vista previa">${ICONOS.ver}</button>
      <a class="icono" href="${src}" download title="Descargar" aria-label="Descargar">${ICONOS.descargar}</a>
      <button class="icono peligro" data-accion="eliminar" title="Eliminar" aria-label="Eliminar">${ICONOS.eliminar}</button>
    </div>`;
  el.querySelector('.titulo').textContent = `${e.nombre} · ${e.de} → ${e.a}`;
  const img = el.querySelector('img');
  img.onload = () => {
    el.querySelector('.meta').textContent =
      `${img.naturalWidth}×${img.naturalHeight} · ${new Date(e.fecha).toLocaleString()} · ${e.modelo}`;
  };
  el.querySelector('a').download = nombreSalida(e);
  el.addEventListener('click', (ev) => {
    const accion = ev.target.closest('[data-accion]')?.dataset.accion;
    if (accion === 'ver') verModal(e);
    if (accion === 'eliminar') eliminar(e, el);
  });
  return el;
}

async function eliminar(e, el) {
  if (!confirm(`¿Eliminar "${e.nombre} · ${e.de} → ${e.a}"? Esta acción no se puede deshacer.`)) return;
  const r = await fetch(`/api/historial/${e.id}`, { method: 'DELETE' });
  if (!r.ok) {
    const datos = await r.json().catch(() => ({}));
    return alert(datos.error || `No se pudo eliminar (error ${r.status})`);
  }
  el.remove();
  actualizarVacio();
}

function verModal(e) {
  $('modal-resultado').src = `/resultados/${e.archivo}`;
  $('modal-texto').textContent = `Resultado ${e.a}`;
  $('modal').showModal();
}
$('modal').addEventListener('click', (ev) => { if (ev.target === $('modal')) $('modal').close(); });

// --- Utilidades ------------------------------------------------------------
function nombreSalida(e) {
  const base = e.nombre.replace(/\.[^.]+$/, '');
  const ext = e.archivo.split('.').pop();
  return `${base}_${e.a.replace(':', 'x')}.${ext}`;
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
