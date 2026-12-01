import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { LockKeyhole } from 'lucide-react';
import { homeFor, useAuth } from '../context/AuthContext';
import AuthCard, { buttonClass, ErrorBox, Field, inputClass } from '../components/AuthCard';

const ResetPasswordPage: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const navigate = useNavigate();
  const { resetPassword } = useAuth();

  if (!token) {
    return (
      <AuthCard icon={<LockKeyhole size={32} />} title="Enlace incompleto">
        <p className="text-gray-600 text-center">
          Abrí el enlace exactamente como llegó en el mail, o pedí uno nuevo.
        </p>
        <Link to="/recuperar" className={`${buttonClass} block text-center mt-6`}>
          Pedir un enlace nuevo
        </Link>
      </AuthCard>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
    if (password !== password2) return setError('Las contraseñas no coinciden.');
    setSending(true);
    try {
      const u = await resetPassword(token, password);
      navigate(homeFor(u), { replace: true });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthCard icon={<LockKeyhole size={32} />} title="Elegí tu contraseña nueva">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <ErrorBox message={error} />

        <Field id="password" label="Contraseña nueva (mínimo 8 caracteres)">
          <input type="password" id="password" autoComplete="new-password" value={password} minLength={8}
            onChange={(e) => setPassword(e.target.value)} className={inputClass} required />
        </Field>

        <Field id="password2" label="Repetila">
          <input type="password" id="password2" autoComplete="new-password" value={password2}
            onChange={(e) => setPassword2(e.target.value)} className={inputClass} required />
        </Field>

        <button type="submit" disabled={sending} className={buttonClass}>
          {sending ? 'Guardando…' : 'Guardar y entrar'}
        </button>
      </form>

      {error && (
        <p className="text-center text-sm text-gray-600 mt-6">
          <Link to="/recuperar" className="text-primary font-bold hover:text-accent">
            Pedir un enlace nuevo
          </Link>
        </p>
      )}
    </AuthCard>
  );
};

export default ResetPasswordPage;
