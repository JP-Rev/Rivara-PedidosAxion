import React, { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { homeFor, useAuth } from '../context/AuthContext';
import AuthCard, { buttonClass, ErrorBox, Field, inputClass } from '../components/AuthCard';

const RegisterPage: React.FC = () => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const navigate = useNavigate();
  const { user, register } = useAuth();

  if (user) return <Navigate to={homeFor(user)} replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 8) return setError('La contraseña debe tener al menos 8 caracteres.');
    if (password !== password2) return setError('Las contraseñas no coinciden.');
    setSending(true);
    try {
      const u = await register(name, email, password);
      navigate(homeFor(u), { replace: true });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthCard icon={<UserPlus size={32} />} title="Creá tu cuenta" subtitle="Tu email va a ser tu usuario">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <ErrorBox message={error} />

        <Field id="name" label="Nombre y apellido">
          <input type="text" id="name" autoComplete="name" value={name} minLength={2} maxLength={80}
            onChange={(e) => setName(e.target.value)} className={inputClass} required />
        </Field>

        <Field id="email" label="Email">
          <input type="email" id="email" autoComplete="email" value={email}
            onChange={(e) => setEmail(e.target.value)} className={inputClass} required />
        </Field>

        <Field id="password" label="Contraseña (mínimo 8 caracteres)">
          <input type="password" id="password" autoComplete="new-password" value={password} minLength={8}
            onChange={(e) => setPassword(e.target.value)} className={inputClass} required />
        </Field>

        <Field id="password2" label="Repetí la contraseña">
          <input type="password" id="password2" autoComplete="new-password" value={password2}
            onChange={(e) => setPassword2(e.target.value)} className={inputClass} required />
        </Field>

        <button type="submit" disabled={sending} className={buttonClass}>
          {sending ? 'Creando cuenta…' : 'Crear cuenta'}
        </button>
      </form>

      <p className="text-center text-sm text-gray-600 mt-6">
        ¿Ya tenés cuenta?{' '}
        <Link to="/login" className="text-primary font-bold hover:text-accent">
          Ingresá
        </Link>
      </p>
    </AuthCard>
  );
};

export default RegisterPage;
