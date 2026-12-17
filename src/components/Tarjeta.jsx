import { useState } from 'react';
import { urlResultado } from '../lib/api.js';
import { nombreDescarga } from '../lib/formatos.js';
import { IconoDescargar, IconoEliminar, IconoVer } from './Iconos.jsx';

export default function Tarjeta({ entrada, onVer, onEliminar }) {
  const [medidas, setMedidas] = useState('');
  const src = urlResultado(entrada.archivo);

  return (
    <article className="card tarjeta">
      <button className="tarjeta-imagen" onClick={onVer} aria-label="Ver vista previa">
        <img src={src} alt="" loading="lazy"
          onLoad={(e) => setMedidas(`${e.target.naturalWidth}×${e.target.naturalHeight}`)} />
      </button>
      <div className="tarjeta-cuerpo">
        <p className="tarjeta-titulo">{entrada.nombre}</p>
        <div className="tarjeta-meta">
          <span className="chip chip-acento">{entrada.de} → {entrada.a}</span>
          {medidas && <span className="chip">{medidas}</span>}
        </div>
        <p className="tarjeta-fecha">{new Date(entrada.fecha).toLocaleString()} · {entrada.modelo}</p>
        <div className="tarjeta-acciones">
          <button className="icono" onClick={onVer} title="Vista previa" aria-label="Vista previa"><IconoVer /></button>
          <a className="icono" href={src} download={nombreDescarga(entrada)} title="Descargar" aria-label="Descargar"><IconoDescargar /></a>
          <button className="icono icono-peligro" onClick={onEliminar} title="Eliminar" aria-label="Eliminar"><IconoEliminar /></button>
        </div>
      </div>
    </article>
  );
}
