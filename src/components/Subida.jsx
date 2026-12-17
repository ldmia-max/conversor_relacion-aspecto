import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_MB, destinosPara, detectarFormato, leerBase64, medirImagen } from '../lib/formatos.js';
import { IconoFlecha, IconoSubir } from './Iconos.jsx';
import VistaPrevia from './VistaPrevia.jsx';

export default function Subida({ conversiones, onConvertir }) {
  const [imagen, setImagen] = useState(null); // { archivo, url, ancho, alto, formato }
  const [destino, setDestino] = useState(null);
  const [error, setError] = useState('');
  const [arrastrando, setArrastrando] = useState(false);
  const [vistaAbierta, setVistaAbierta] = useState(false);
  const cerrarVista = useCallback(() => setVistaAbierta(false), []);
  const input = useRef(null);

  // Libera la URL temporal de la vista previa al cambiar de imagen o desmontar.
  useEffect(() => () => imagen && URL.revokeObjectURL(imagen.url), [imagen]);

  const destinos = imagen?.formato ? destinosPara(imagen.formato, conversiones) : [];

  async function cargar(archivo) {
    setError('');
    setDestino(null);
    if (!archivo) return;
    if (!/\.(jpe?g|png)$/i.test(archivo.name)) return setError('Solo se admiten archivos .jpg o .png');
    if (archivo.size > MAX_MB * 1024 * 1024) return setError(`La imagen supera ${MAX_MB} MB`);

    const url = URL.createObjectURL(archivo);
    try {
      const { ancho, alto } = await medirImagen(url);
      const formato = detectarFormato(ancho, alto);
      setImagen({ archivo, url, ancho, alto, formato });

      if (!formato) {
        return setError(`Relación no soportada (${ancho}×${alto}). Usa imágenes 1:1, 9:16 o 16:9.`);
      }
      const opciones = destinosPara(formato, conversiones);
      if (!opciones.length) return setError(`No hay prompts en prompts.txt que empiecen con "De ${formato} a …".`);
      if (opciones.length === 1) setDestino(opciones[0]);
    } catch (e) {
      URL.revokeObjectURL(url);
      setError(e.message);
    }
  }

  async function enviar() {
    const base64 = await leerBase64(imagen.archivo);
    onConvertir({ imagen: base64, nombre: imagen.archivo.name, de: imagen.formato, a: destino });
  }

  function soltar(e) {
    e.preventDefault();
    setArrastrando(false);
    cargar(e.dataTransfer.files[0]);
  }

  // Sin imagen, la zona abre el selector de archivos; con imagen, abre la vista previa.
  const clicZona = () => (imagen ? setVistaAbierta(true) : input.current.click());

  return (
    <section className="card subida">
      <div
        role="button"
        tabIndex={0}
        aria-label={imagen ? 'Ver vista previa de la imagen subida' : 'Seleccionar imagen'}
        className={`zona ${arrastrando ? 'zona-activa' : ''} ${imagen ? 'zona-con-imagen' : ''}`}
        onClick={clicZona}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), clicZona())}
        onDragOver={(e) => { e.preventDefault(); setArrastrando(true); }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={soltar}
      >
        {/* stopPropagation: el clic programático en el input no debe llegar a la zona (abriría la vista previa). */}
        <input ref={input} type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" hidden
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => { cargar(e.target.files[0]); e.target.value = ''; }} />
        {imagen ? (
          <img src={imagen.url} alt="Imagen subida" />
        ) : (
          <span className="zona-vacia">
            <span className="zona-icono"><IconoSubir size={22} /></span>
            <strong>Arrastra tu anuncio aquí</strong>
            <span>o haz clic para seleccionarlo · JPG o PNG, máx. {MAX_MB} MB</span>
          </span>
        )}
      </div>

      <div className="subida-panel">
        <h2>1. Sube tu anuncio</h2>
        <p className="texto-suave">
          Detectamos el formato automáticamente y usaremos todo el potencial de la IA para ayudarte.
        </p>

        {imagen && (
          <div className="detalle">
            <span className="chip">{imagen.archivo.name}</span>
            <span className="chip">{imagen.ancho}×{imagen.alto}</span>
            {imagen.formato && <span className="chip chip-acento">Formato {imagen.formato}</span>}
          </div>
        )}

        {destinos.length > 0 && (
          <>
            <h2>2. Elige el formato de salida</h2>
            <div className="destinos" role="radiogroup">
              {destinos.map((a) => (
                <button key={a} type="button" role="radio" aria-checked={destino === a}
                  className={`opcion ${destino === a ? 'opcion-activa' : ''}`} onClick={() => setDestino(a)}>
                  {imagen.formato} <IconoFlecha size={14} /> {a}
                </button>
              ))}
            </div>
          </>
        )}

        {error && <p className="aviso-error">{error}</p>}

        <div className="subida-acciones">
          {!imagen && (
            <button className="btn btn-fantasma" onClick={() => input.current.click()}>Seleccionar archivo</button>
          )}
          {imagen && (
            <>
              <button className="btn btn-primario" disabled={!destino} onClick={enviar}>
                Convertir <IconoFlecha size={16} />
              </button>
              <button className="btn btn-fantasma" onClick={() => input.current.click()}>Cambiar imagen</button>
            </>
          )}
        </div>
      </div>

      {vistaAbierta && imagen && (
        <VistaPrevia
          src={imagen.url}
          titulo={`${imagen.archivo.name} · ${imagen.ancho}×${imagen.alto} (original)`}
          onCerrar={cerrarVista}
        />
      )}
    </section>
  );
}
