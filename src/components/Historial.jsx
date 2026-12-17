import Tarjeta from './Tarjeta.jsx';

export default function Historial({ entradas, pendientes, retencionDias, onVer, onEliminar, onQuitarPendiente }) {
  const total = entradas.length + pendientes.length;

  return (
    <section className="historial">
      <div className="historial-titulo">
        <h2>Historial</h2>
        {total > 0 && <span className="chip">{entradas.length} {entradas.length === 1 ? 'imagen' : 'imágenes'}</span>}
      </div>
      {retencionDias > 0 && (
        <p className="texto-suave historial-aviso">
          Las imágenes se eliminan automáticamente a los {retencionDias} {retencionDias === 1 ? 'día' : 'días'}.
        </p>
      )}

      {total === 0 ? (
        <p className="texto-suave">Aún no hay imágenes generadas.</p>
      ) : (
        <div className="rejilla">
          {pendientes.map((p) => (
            <article key={p.id} className={`card tarjeta ${p.error ? 'tarjeta-fallida' : ''}`}>
              <div className="tarjeta-imagen cargando">
                {p.error ? <span>{p.error}</span> : <><span className="giro" />Generando…</>}
              </div>
              <div className="tarjeta-cuerpo">
                <p className="tarjeta-titulo">{p.titulo}</p>
                {p.error && (
                  <button className="btn btn-fantasma btn-chico" onClick={() => onQuitarPendiente(p.id)}>Quitar</button>
                )}
              </div>
            </article>
          ))}
          {entradas.map((e) => (
            <Tarjeta key={e.id} entrada={e} onVer={() => onVer(e)} onEliminar={() => onEliminar(e)} />
          ))}
        </div>
      )}
    </section>
  );
}
