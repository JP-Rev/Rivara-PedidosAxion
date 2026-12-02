import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { KeyRound, MailCheck } from 'lucide-react';
import { api } from '../lib/api';
import AuthCard, { buttonClass, ErrorBox, Field, inputClass } from '../components/AuthCard';

const ForgotPasswordPage: React.FC = () => {
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      await api.forgot(email);
      setSent(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  if (sent) {
    return (
      <AuthCard icon={<MailCheck size={32} />} title="Revisá tu correo">
        <p className="text-gray-600 text-center leading-relaxed">
          Si <b>{email}</b> está registrado, te enviamos un mail con tu usuario y un enlace para
          elegir una contraseña nueva. El enlace vence en 60 minutos.
        </p>
        <p className="text-gray-500 text-sm text-center mt-4">
          ¿No llegó? Mirá en la carpeta de spam o correo no deseado.
        </p>
        <Link to="/login" className={`${buttonClass} block text-center mt-6`}>
          Volver a ingresar
        </Link>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      icon={<KeyRound size={32} />}
      title="Recuperá tu acceso"
      subtitle="Ingresá el email con el que te registraste y te mandamos tu usuario y un enlace para cambiar la contraseña"
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        <ErrorBox message={error} />

        <Field id="email" label="Email">
          <input type="email" id="email" autoComplete="email" value={email}
            onChange={(e) => setEmail(e.target.value)} className={inputClass} required />
        </Field>

        <button type="submit" disabled={sending} className={buttonClass}>
          {sending ? 'Enviando…' : 'Enviarme el mail'}
        </button>
      </form>

      <p className="text-center text-sm text-gray-600 mt-6">
        <Link to="/login" className="text-primary font-bold hover:text-accent">
          Volver a ingresar
        </Link>
      </p>
    </AuthCard>
  );
};

export default ForgotPasswordPage;
