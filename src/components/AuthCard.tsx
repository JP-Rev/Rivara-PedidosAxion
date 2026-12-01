import React from 'react';

interface AuthCardProps {
  icon: React.ReactNode;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

// Tarjeta comun para login, registro y recuperacion de acceso
const AuthCard: React.FC<AuthCardProps> = ({ icon, title, subtitle, children }) => (
  <div className="min-h-[75vh] flex items-center justify-center">
    <div className="bg-white rounded-xl shadow-md w-full max-w-md overflow-hidden">
      <div className="h-1.5 bg-accent" />
      <div className="p-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-primary/10 mb-4 text-primary">
            {icon}
          </div>
          <h1 className="text-2xl font-bold text-gray-800">{title}</h1>
          {subtitle && <p className="text-gray-500 mt-2 text-sm">{subtitle}</p>}
        </div>
        {children}
      </div>
    </div>
  </div>
);

export const inputClass =
  'w-full px-3 py-2.5 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent';

export const buttonClass =
  'w-full bg-primary hover:bg-primary-dark disabled:opacity-60 text-white font-medium py-2.5 px-4 rounded-md transition-colors';

export const ErrorBox: React.FC<{ message: string }> = ({ message }) =>
  message ? <div className="bg-red-50 text-red-600 p-3 rounded-md text-sm">{message}</div> : null;

export const Field: React.FC<{
  id: string;
  label: string;
  children: React.ReactNode;
}> = ({ id, label, children }) => (
  <div>
    <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1">
      {label}
    </label>
    {children}
  </div>
);

export default AuthCard;
