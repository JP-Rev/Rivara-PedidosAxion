import React, { createContext, useCallback, useContext, useRef, useState } from 'react';

const ToastContext = createContext<(msg: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

// Aviso breve arriba de la pantalla (diseño v3)
export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [msg, setMsg] = useState('');
  const timer = useRef<number>();

  const show = useCallback((m: string) => {
    window.clearTimeout(timer.current);
    setMsg(m);
    timer.current = window.setTimeout(() => setMsg(''), 2600);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      {msg && (
        <div className="fixed inset-x-4 top-[calc(var(--hh,76px)+8px)] z-[70] flex justify-center pointer-events-none" role="status">
          <div className="max-w-[440px] w-full px-4 py-3.5 rounded-2xl bg-ink text-white text-sm font-semibold shadow-nav flex items-center gap-2.5">
            <span className="w-2 h-2 rounded-full bg-accent flex-none" />
            {msg}
          </div>
        </div>
      )}
    </ToastContext.Provider>
  );
};
