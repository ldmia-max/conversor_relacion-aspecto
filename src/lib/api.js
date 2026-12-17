// Llamadas al servidor. Todas lanzan Error con el mensaje del servidor si fallan.

async function pedir(url, opciones) {
  const r = await fetch(url, opciones);
  const datos = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(datos.error || `Error ${r.status}`);
  return datos;
}

export const obtenerConversiones = () => pedir('/api/conversiones');

export const obtenerConfig = () => pedir('/api/config');

export const obtenerHistorial = () => pedir('/api/historial');

export const convertir = (cuerpo) =>
  pedir('/api/convertir', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });

export const eliminar = (id) => pedir(`/api/historial/${id}`, { method: 'DELETE' });

export const urlResultado = (archivo) => `/resultados/${archivo}`;
