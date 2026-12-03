import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { homeFor, useAuth } from '../context/AuthContext';
import AuthCard, { buttonClass, ErrorBox, Field, inputClass } from '../components/AuthCard';

const LoginPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, login } = useAuth();

  if (user) return <Navigate to={homeFor(user)} replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      const u = await login(email, password);
      // Vuelve a la pantalla que pidio, solo si corresponde a su rol
      const from: string | undefined = location.state?.from?.pathname;
      const adminPaths = ['/counter', '/processed', '/productos', '/usuarios'];
      const allowed = from && (u.role === 'admin') === adminPaths.includes(from);
      navigate(allowed ? from! : homeFor(u), { replace: true });
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  return (
    <AuthCard icon={<LogIn size={32} />} title="Ingresá a tu cuenta" subtitle="Para el personal del mostrador y para que tu pedido salga a tu nombre">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <ErrorBox message={error} />

        <Field id="email" label="Email">
          <input type="email" id="email" autoComplete="email" value={email}
            onChange={(e) => setEmail(e.target.value)} className={inputClass} required />
        </Field>

        <Field id="password" label="Contraseña">
          <input type="password" id="password" autoComplete="current-password" value={password}
            onChange={(e) => setPassword(e.target.value)} className={inputClass} required />
        </Field>

        <div className="text-right">
          <Link to="/recuperar" className="text-sm text-primary hover:text-accent">
            ¿Olvidaste tu usuario o contraseña?
          </Link>
        </div>

        <button type="submit" disabled={sending} className={buttonClass}>
          {sending ? 'Ingresando…' : 'Ingresar'}
        </button>
      </form>

      <p className="text-center text-sm text-gray-600 mt-6">
        ¿No tenés cuenta?{' '}
        <Link to="/registro" className="text-primary font-bold hover:text-accent">
          Registrate
        </Link>
      </p>

      <p className="text-center text-sm text-gray-600 mt-2">
        O{' '}
        <Link to="/" className="text-primary font-bold hover:text-accent">
          hacé tu pedido sin cuenta
        </Link>
      </p>
    </AuthCard>
  );
};

export default LoginPage;
