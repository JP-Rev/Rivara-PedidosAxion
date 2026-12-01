import React from 'react';
import logo from '../assets/axion-logo.png';

interface AuthCardProps {
  icon?: React.ReactNode; // compatibilidad: el diseño v3 usa el logo en lugar de un icono
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

// Pantallas de ingreso, registro y recuperacion (diseño v3 "Acceso")
const AuthCard: React.FC<AuthCardProps> = ({ title, subtitle, children }) => (
  <div className="max-w-[440px] mx-auto px-4 pt-8 pb-16">
    <img src={logo} alt="Axion energy" className="w-24 h-auto" />
    <h1 className="mt-[18px] mb-1.5 text-[28px] leading-tight font-extrabold tracking-[-0.02em]">{title}</h1>
    {subtitle && <p className="m-0 mb-[22px] text-[15px] text-muted">{subtitle}</p>}
    {!subtitle && <div className="mb-[22px]" />}
    {children}
  </div>
);

export const inputClass = 'campo-borde';
export const buttonClass = 'btn-primario';

export const ErrorBox: React.FC<{ message: string }> = ({ message }) =>
  message ? (
    <div role="alert" className="px-3.5 py-3 rounded-[14px] bg-danger-bg text-danger text-sm font-semibold">{message}</div>
  ) : null;

export const Field: React.FC<{ id: string; label: string; children: React.ReactNode }> = ({ id, label, children }) => (
  <label htmlFor={id} className="etiqueta">
    {label}
    {children}
  </label>
);

export default AuthCard;
