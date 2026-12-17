import { useEffect } from 'react';
import { urlResultado } from '../lib/api.js';
import { IconoCerrar } from './Iconos.jsx';

export default function VistaPrevia({ entrada, onCerrar }) {
  // Cerrar con Escape y bloquear el scroll de la página mientras está abierta.
  useEffect(() => {
    const tecla = (e) => e.key === 'Escape' && onCerrar();
    document.addEventListener('keydown', tecla);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', tecla);
      document.body.style.overflow = '';
    };
  }, [onCerrar]);

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label="Vista previa" onClick={onCerrar}>
      <button className="modal-cerrar" onClick={onCerrar} aria-label="Cerrar"><IconoCerrar size={20} /></button>
      <figure onClick={(e) => e.stopPropagation()}>
        <img src={urlResultado(entrada.archivo)} alt={`Resultado ${entrada.a}`} />
        <figcaption>{entrada.nombre} · {entrada.de} → {entrada.a}</figcaption>
      </figure>
    </div>
  );
}
