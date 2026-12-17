import { IconoMas } from './Iconos.jsx';

export default function Cabecera({ onNuevo }) {
  return (
    <header className="cabecera">
      <div className="contenedor cabecera-fila">
        <a href="/" className="marca" aria-label="Conversor de formatos, de Los de Marketing">
          <img src="/logo-ldm.svg" alt="Los de Marketing" width="4404" height="1419" />
          <span>Conversor de formatos</span>
        </a>
        <button className="btn btn-primario" onClick={onNuevo}>
          <IconoMas size={16} /> Generar nuevo anuncio
        </button>
      </div>
    </header>
  );
}
