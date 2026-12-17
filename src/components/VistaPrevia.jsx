import { useEffect } from 'react';
import { IconoCerrar } from './Iconos.jsx';

// Muestra una imagen a tamaño completo sobre la página. Se cierra con Escape, con la X o al hacer clic fuera.
export default function VistaPrevia({ src, titulo, onCerrar }) {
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
        <img src={src} alt={titulo} />
        <figcaption>{titulo}</figcaption>
      </figure>
    </div>
  );
}
