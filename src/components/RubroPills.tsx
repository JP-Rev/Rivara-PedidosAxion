import React, { useEffect, useRef } from 'react';
import type { Producto, Rubro } from '../lib/api';
import { tinteDe } from '../utils/formatters';

// Pastillas de rubro (diseño v3): circulo con la foto de un producto del rubro, o su inicial
const RubroPills: React.FC<{
  rubros: Rubro[];
  productos: Producto[];
  activo: string | null;          // null = "Todos"
  onSelect: (id: string | null) => void;
  conTodos?: boolean;
  todosLabel?: string;            // texto de la primera pastilla ("Todos", "Destacados"...)
  todosIcono?: React.ReactNode;   // icono en el circulo de la primera pastilla
}> = ({ rubros, productos, activo, onSelect, conTodos = true, todosLabel = 'Todos', todosIcono }) => {
  // Que la pastilla elegida quede a la vista (en el celular la fila se desliza)
  const fila = useRef<HTMLDivElement>(null);
  useEffect(() => {
    fila.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
  }, [activo]);
  const fotoDe = (id: string) => productos.find((p) => p.rubro === id && p.imagen)?.imagen ?? null;
  const items: { id: string | null; nombre: string }[] = [
    ...(conTodos ? [{ id: null, nombre: todosLabel }] : []),
    ...rubros.map((r) => ({ id: r.id, nombre: r.nombre })),
  ];
  return (
    <div ref={fila} className="flex gap-2 overflow-x-auto hide-scrollbar px-5 pt-3 pb-3.5" role="tablist" aria-label="Rubros">
      {items.map((r) => {
        const on = activo === r.id;
        const foto = r.id ? fotoDe(r.id) : null;
        return (
          <button
            key={r.id ?? 'todos'}
            role="tab"
            aria-selected={on}
            onClick={() => onSelect(r.id)}
            className={`flex-none h-[42px] pl-1.5 pr-3.5 rounded-full flex items-center gap-2 text-[13px] font-bold whitespace-nowrap ${
              on ? 'bg-spot text-white shadow-[0_4px_10px_rgba(201,0,130,0.3)]' : 'bg-white text-ink-2 shadow-[0_4px_12px_rgba(150,150,154,0.22)]'
            }`}
          >
            <span
              className="w-[30px] h-[30px] rounded-full flex items-center justify-center text-xs font-extrabold text-primary bg-cover bg-center"
              style={{ backgroundColor: on ? '#fff' : tinteDe(r.id ?? 'todos'), backgroundImage: foto ? `url("${foto}")` : undefined }}
            >
              {!foto && (r.id === null && todosIcono ? todosIcono : r.nombre.charAt(0))}
            </span>
            {r.nombre}
          </button>
        );
      })}
    </div>
  );
};

export default RubroPills;
