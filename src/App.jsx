import { useEffect, useRef, useState } from 'react';
import * as api from './lib/api.js';
import Cabecera from './components/Cabecera.jsx';
import Subida from './components/Subida.jsx';
import Historial from './components/Historial.jsx';
import VistaPrevia from './components/VistaPrevia.jsx';

export default function App() {
  const [conversiones, setConversiones] = useState([]);
  const [historial, setHistorial] = useState([]);
  const [pendientes, setPendientes] = useState([]); // conversiones en curso o fallidas
  const [vista, setVista] = useState(null);          // entrada abierta en la vista previa
  const [claveSubida, setClaveSubida] = useState(0); // cambiarla reinicia el panel de subida
  const [errorCarga, setErrorCarga] = useState('');
  const [retencionDias, setRetencionDias] = useState(0);
  const contador = useRef(0);

  useEffect(() => {
    Promise.all([api.obtenerConversiones(), api.obtenerHistorial(), api.obtenerConfig()])
      .then(([c, h, config]) => { setConversiones(c); setHistorial(h); setRetencionDias(config.retencionDias); })
      .catch((e) => setErrorCarga(`No se pudo conectar con el servidor: ${e.message}`));
  }, []);

  function nuevoAnuncio() {
    setClaveSubida((k) => k + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function convertir(datos) {
    const id = `pendiente-${++contador.current}`;
    const titulo = `${datos.nombre} · ${datos.de} → ${datos.a}`;
    setPendientes((p) => [{ id, titulo }, ...p]);
    try {
      const entrada = await api.convertir(datos);
      setHistorial((h) => [entrada, ...h]);
      setPendientes((p) => p.filter((x) => x.id !== id));
    } catch (e) {
      setPendientes((p) => p.map((x) => (x.id === id ? { ...x, error: e.message } : x)));
    }
  }

  async function eliminar(entrada) {
    if (!confirm(`¿Eliminar "${entrada.nombre} · ${entrada.de} → ${entrada.a}"? Esta acción no se puede deshacer.`)) return;
    try {
      await api.eliminar(entrada.id);
      setHistorial((h) => h.filter((x) => x.id !== entrada.id));
    } catch (e) {
      alert(e.message);
    }
  }

  return (
    <>
      <Cabecera onNuevo={nuevoAnuncio} />
      <main className="contenedor">
        <section className="intro">
          <span className="insignia"><span className="punto" />Conversor de formatos · por Los de Marketing</span>
          <h1>Adapta tu anuncio a <span className="degradado">cada formato.</span></h1>
          <p>Sube un JPG o PNG en 1:1, 9:16 o 16:9 y Gemini lo adapta conservando logos, textos y personajes.</p>
        </section>

        {errorCarga && <p className="aviso-error">{errorCarga}</p>}

        <Subida key={claveSubida} conversiones={conversiones} onConvertir={convertir} />

        <Historial
          entradas={historial}
          pendientes={pendientes}
          retencionDias={retencionDias}
          onVer={setVista}
          onEliminar={eliminar}
          onQuitarPendiente={(id) => setPendientes((p) => p.filter((x) => x.id !== id))}
        />
      </main>

      {vista && (
        <VistaPrevia
          src={api.urlResultado(vista.archivo)}
          titulo={`${vista.nombre} · ${vista.de} → ${vista.a}`}
          onCerrar={() => setVista(null)}
        />
      )}
    </>
  );
}
