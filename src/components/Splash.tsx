import React, { useEffect, useState } from 'react';
import logoBlanco from '../assets/axion-logo-blanco.png';

const DURACION_MS = 2400;

// Animacion de carga: la palabra "Spot" se dibuja a mano, aparece el "!" y la frase del sitio de Axion.
// Se muestra una vez por carga de la app (abrir o recargar). Tocando se saltea.
const Splash: React.FC = () => {
  const [visible, setVisible] = useState(true);
  const [saliendo, setSaliendo] = useState(false);
  const [fuenteLista, setFuenteLista] = useState(false);

  // Esperar la letra manuscrita (Caveat) para que el trazo se dibuje con la forma correcta
  useEffect(() => {
    const listo = () => setFuenteLista(true);
    const t = window.setTimeout(listo, 700); // si la fuente tarda, se anima igual
    document.fonts?.load('700 120px Caveat').then(listo, listo);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!fuenteLista) return;
    const t1 = window.setTimeout(() => setSaliendo(true), DURACION_MS);
    const t2 = window.setTimeout(() => setVisible(false), DURACION_MS + 350);
    return () => { window.clearTimeout(t1); window.clearTimeout(t2); };
  }, [fuenteLista]);

  if (!visible) return null;

  const cerrar = () => {
    setSaliendo(true);
    window.setTimeout(() => setVisible(false), 300);
  };

  return (
    <div
      onClick={cerrar}
      role="status"
      aria-label="Cargando Axion Pedidos"
      className={`fixed inset-0 z-[100] bg-[linear-gradient(180deg,#46002D_0%,#9A0064_55%,#C90082_100%)] flex flex-col items-center justify-center transition-opacity duration-300 ${
        saliendo ? 'opacity-0' : 'opacity-100'}`}
    >
      <img src={logoBlanco} alt="Axion energy" className="absolute top-[max(28px,env(safe-area-inset-top))] w-[120px] h-auto opacity-90" />

      <div className={`relative ${fuenteLista ? 'splash-on' : 'opacity-0'}`}>
        <svg viewBox="0 0 360 170" className="w-[280px] sm:w-[340px] h-auto overflow-visible" aria-hidden="true">
          <text x="18" y="128" className="splash-spot" fontFamily="Caveat, cursive" fontWeight="700" fontSize="150">
            Spot
          </text>
          <g className="splash-bang">
            <path d="M302 8 C 298 44, 293 78, 289 106" stroke="#fff" strokeWidth="11" strokeLinecap="round" fill="none" />
            <circle cx="285" cy="136" r="8" fill="#fff" />
          </g>
        </svg>
      </div>

      <div className={`mt-2 text-white text-[22px] sm:text-[26px] font-extrabold tracking-[-0.01em] ${fuenteLista ? 'splash-frase' : 'opacity-0'}`}>
        Hay un Spot para vos.
      </div>

      <div className={`absolute bottom-[max(40px,env(safe-area-inset-bottom))] flex gap-1.5 ${fuenteLista ? 'splash-frase' : 'opacity-0'}`}>
        <span className="splash-punto" />
        <span className="splash-punto [animation-delay:150ms]" />
        <span className="splash-punto [animation-delay:300ms]" />
      </div>
    </div>
  );
};

export default Splash;
