// Relaciones de aspecto reconocidas (ancho / alto).
export const FORMATOS = {
  '1:1': 1,
  '9:16': 9 / 16,
  '16:9': 16 / 9,
};

export const TOLERANCIA = 0.02; // ±2 %
export const MAX_MB = 20;

export function detectarFormato(ancho, alto) {
  const relacion = ancho / alto;
  return Object.keys(FORMATOS).find((k) => Math.abs(relacion / FORMATOS[k] - 1) <= TOLERANCIA);
}

// Destinos posibles para un formato según los bloques "De X a Y" de prompts.txt.
export function destinosPara(formato, conversiones) {
  return conversiones.filter((c) => c.startsWith(`${formato}>`)).map((c) => c.split('>')[1]);
}

export function nombreDescarga(entrada) {
  const base = entrada.nombre.replace(/\.[^.]+$/, '');
  const ext = entrada.archivo.split('.').pop();
  return `${base}_${entrada.a.replace(':', 'x')}.${ext}`;
}

export function leerBase64(archivo) {
  return new Promise((ok, mal) => {
    const lector = new FileReader();
    lector.onload = () => ok(lector.result.split(',')[1]);
    lector.onerror = () => mal(new Error('No se pudo leer el archivo'));
    lector.readAsDataURL(archivo);
  });
}

export function medirImagen(src) {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.onload = () => ok({ ancho: img.naturalWidth, alto: img.naturalHeight });
    img.onerror = () => mal(new Error('No se pudo leer la imagen'));
    img.src = src;
  });
}
