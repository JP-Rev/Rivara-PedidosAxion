import React, { useCallback, useEffect, useState } from 'react';
import { Copy, KeyRound, Mail, ShieldCheck, ShieldOff, Trash2 } from 'lucide-react';
import { api, UsuarioAdmin } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { plural } from '../utils/formatters';
import { Chevron, EmptyState, PageTitle, SearchBox, Sheet } from '../components/ui';

const fecha = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('es-AR') : '—');

const Accion: React.FC<{ icon: React.ReactNode; title: string; text: string; onClick: () => void; danger?: boolean; disabled?: boolean }> = ({
  icon, title, text, onClick, danger, disabled,
}) => (
  <button onClick={onClick} disabled={disabled}
          className={`w-full flex items-center gap-3 p-3 rounded-2xl text-left disabled:opacity-50 ${danger ? 'hover:bg-danger-bg' : 'hover:bg-tint'}`}>
    <span className={`w-10 h-10 rounded-xl flex items-center justify-center flex-none ${danger ? 'bg-danger-bg text-danger' : 'bg-tint text-primary'}`}>
      {icon}
    </span>
    <span className="min-w-0">
      <span className={`block text-sm font-bold ${danger ? 'text-danger' : 'text-ink'}`}>{title}</span>
      <span className="block text-xs text-muted">{text}</span>
    </span>
  </button>
);

const UsersPage: React.FC = () => {
  const { user: yo } = useAuth();
  const toast = useToast();
  const [q, setQ] = useState('');
  const [usuarios, setUsuarios] = useState<UsuarioAdmin[] | null>(null);
  const [error, setError] = useState('');
  const [abierto, setAbierto] = useState<number | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [clave, setClave] = useState<{ email: string; password: string } | null>(null);

  const cargar = useCallback(async (texto: string) => {
    try {
      setUsuarios(await api.usuarios(texto));
      setError('');
    } catch (e: any) {
      setError(e.message);
    }
  }, []);

  // Busqueda con una pequeña demora para no consultar en cada tecla
  useEffect(() => {
    const t = window.setTimeout(() => cargar(q.trim()), 250);
    return () => window.clearTimeout(t);
  }, [q, cargar]);

  const run = async (fn: () => Promise<void>) => {
    setOcupado(true);
    try { await fn(); } catch (e: any) { toast(e.message); } finally { setOcupado(false); }
  };

  const cambiarRol = (u: UsuarioAdmin) => {
    const nuevo = u.role === 'admin' ? 'user' : 'admin';
    const msg = nuevo === 'admin'
      ? `¿Darle acceso al mostrador a ${u.name}? Va a poder ver y gestionar todos los pedidos y usuarios.`
      : `¿Quitarle el acceso al mostrador a ${u.name}? Va a pasar a ser cliente.`;
    if (!window.confirm(msg)) return;
    run(async () => {
      const r = await api.actualizarUsuario(u.id, { role: nuevo });
      setUsuarios((us) => us && us.map((x) => (x.id === u.id ? r : x)));
      toast(nuevo === 'admin' ? `${u.name} ahora es del mostrador` : `${u.name} ahora es cliente`);
    });
  };

  const enviarMail = (u: UsuarioAdmin) => run(async () => {
    const r = await api.enviarRecuperacion(u.id);
    toast(r.message);
  });

  const temporal = (u: UsuarioAdmin) => {
    if (!window.confirm(`¿Generar una contraseña temporal para ${u.name}? La actual deja de funcionar y se cierran sus sesiones.`)) return;
    run(async () => {
      const r = await api.claveTemporal(u.id);
      setClave({ email: u.email, password: r.password });
    });
  };

  const eliminar = (u: UsuarioAdmin) => {
    if (!window.confirm(`¿Eliminar la cuenta de ${u.name} (${u.email})? Sus pedidos se conservan. No se puede deshacer.`)) return;
    run(async () => {
      await api.eliminarUsuario(u.id);
      setUsuarios((us) => us && us.filter((x) => x.id !== u.id));
      setAbierto(null);
      toast('Cuenta eliminada');
    });
  };

  const copiar = async () => {
    if (!clave) return;
    try {
      await navigator.clipboard.writeText(clave.password);
      toast('Contraseña copiada');
    } catch {
      toast('No se pudo copiar: anotala a mano');
    }
  };

  return (
    <div className="max-w-[760px] mx-auto px-4 pt-1">
      <PageTitle title="Usuarios" sub={usuarios ? plural(usuarios.length, 'cuenta', 'cuentas') + (q.trim() ? ' encontradas' : '') : 'Cargando…'} />
      <div className="sticky top-[var(--hh)] z-20 bg-white/95 pt-3.5 pb-3">
        <SearchBox value={q} onChange={setQ} placeholder="Buscar por nombre o email" />
      </div>
      {error && <div className="mb-4 p-3.5 rounded-2xl bg-danger-bg text-danger text-sm font-semibold">{error}</div>}

      {usuarios && usuarios.length === 0 ? (
        <EmptyState title="No hay cuentas que coincidan" text="Probá con otra parte del nombre o del email." />
      ) : (
        <div className="flex flex-col gap-2.5">
          {usuarios?.map((u) => {
            const open = abierto === u.id;
            const soyYo = u.id === yo?.id;
            return (
              <div key={u.id} className="bg-white rounded-[20px] shadow-soft overflow-hidden">
                <button onClick={() => setAbierto(open ? null : u.id)} aria-expanded={open}
                        className="w-full flex items-center gap-3 px-3.5 py-3 text-left text-ink">
                  <div className={`w-11 h-11 rounded-[14px] flex items-center justify-center font-extrabold flex-none ${
                    u.role === 'admin' ? 'bg-primary text-white' : 'bg-tint text-primary'}`}>
                    {u.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-extrabold truncate">{u.name}</span>
                      {u.role === 'admin' && <span className="flex-none px-2 py-0.5 rounded-full text-[11px] font-bold bg-primary text-white">Mostrador</span>}
                      {soyYo && <span className="flex-none px-2 py-0.5 rounded-full text-[11px] font-bold bg-field text-muted">Vos</span>}
                    </div>
                    <div className="text-[13px] text-muted truncate">{u.email}</div>
                  </div>
                  <Chevron open={open} />
                </button>
                {open && (
                  <div className="px-3 pb-3">
                    <div className="mx-1 mb-2 grid grid-cols-3 gap-2 text-center">
                      <div className="p-2 rounded-xl bg-field"><div className="font-extrabold">{u.orders}</div><div className="text-[11px] text-muted font-bold">Pedidos</div></div>
                      <div className="p-2 rounded-xl bg-field"><div className="font-extrabold text-sm">{fecha(u.last_order)}</div><div className="text-[11px] text-muted font-bold">Último pedido</div></div>
                      <div className="p-2 rounded-xl bg-field"><div className="font-extrabold text-sm">{fecha(u.created_at)}</div><div className="text-[11px] text-muted font-bold">Alta</div></div>
                    </div>
                    <Accion icon={<Mail size={18} />} title="Enviar mail para cambiar la contraseña" disabled={ocupado}
                            text="Le llega su usuario y un enlace válido por 60 minutos." onClick={() => enviarMail(u)} />
                    {!soyYo && (
                      <>
                        <Accion icon={<KeyRound size={18} />} title="Generar contraseña temporal" disabled={ocupado}
                                text="Para pasársela en persona o por teléfono." onClick={() => temporal(u)} />
                        <Accion icon={u.role === 'admin' ? <ShieldOff size={18} /> : <ShieldCheck size={18} />} disabled={ocupado}
                                title={u.role === 'admin' ? 'Quitar acceso al mostrador' : 'Dar acceso al mostrador'}
                                text={u.role === 'admin' ? 'Pasa a ser cliente.' : 'Puede ver pedidos, productos y usuarios.'}
                                onClick={() => cambiarRol(u)} />
                        <Accion icon={<Trash2 size={18} />} title="Eliminar cuenta" danger disabled={ocupado}
                                text="Sus pedidos quedan en el historial." onClick={() => eliminar(u)} />
                      </>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Sheet open={!!clave} onClose={() => setClave(null)} title="Contraseña temporal">
        {clave && (
          <div className="flex flex-col gap-4">
            <p className="m-0 text-sm text-muted">
              Pasale esta contraseña a <b className="text-ink">{clave.email}</b>. Se muestra <b className="text-ink">una sola vez</b>.
              Cuando entre, conviene que la cambie desde «¿Olvidaste tu contraseña?».
            </p>
            <div className="p-4 rounded-2xl bg-field text-center font-mono text-2xl font-bold tracking-wider select-all">{clave.password}</div>
            <button onClick={copiar} className="btn-primario flex items-center justify-center gap-2"><Copy size={18} /> Copiar</button>
          </div>
        )}
      </Sheet>
    </div>
  );
};

export default UsersPage;
