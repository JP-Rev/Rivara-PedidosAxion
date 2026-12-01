import React from 'react';
import type { Producto, Rubro } from '../lib/api';
import { tinteDe } from '../utils/formatters';

// Pastillas de rubro (diseño v3): circulo con la foto de un producto del rubro, o su inicial
const RubroPills: React.FC<{
  rubros: Rubro[];
  productos: Producto[];
  activo: string | null;          // null = "Todos"
  onSelect: (id: string | null) => void;
  conTodos?: boolean;
}> = ({ rubros, productos, activo, onSelect, conTodos = true }) => {
  const fotoDe = (id: string) => productos.find((p) => p.rubro === id && p.imagen)?.imagen ?? null;
  const items: { id: string | null; nombre: string }[] = [
    ...(conTodos ? [{ id: null, nombre: 'Todos' }] : []),
    ...rubros.map((r) => ({ id: r.id, nombre: r.nombre })),
  ];
  return (
    <div className="flex gap-3 overflow-x-auto hide-scrollbar px-5 pt-4 pb-[18px]" role="tablist" aria-label="Rubros">
      {items.map((r) => {
        const on = activo === r.id;
        const foto = r.id ? fotoDe(r.id) : null;
        return (
          <button
            key={r.id ?? 'todos'}
            role="tab"
            aria-selected={on}
            onClick={() => onSelect(r.id)}
            className={`flex-none h-[60px] pl-2 pr-5 rounded-full flex items-center gap-2.5 text-[15px] font-bold whitespace-nowrap ${
              on ? 'bg-primary text-white shadow-brand' : 'bg-white text-ink-2 shadow-pill'
            }`}
          >
            <span
              className="w-11 h-11 rounded-full flex items-center justify-center text-base font-extrabold text-primary bg-cover bg-center"
              style={{ backgroundColor: on ? '#fff' : tinteDe(r.id ?? 'todos'), backgroundImage: foto ? `url("${foto}")` : undefined }}
            >
              {!foto && r.nombre.charAt(0)}
            </span>
            {r.nombre}
          </button>
        );
      })}
    </div>
  );
};

export default RubroPills;
