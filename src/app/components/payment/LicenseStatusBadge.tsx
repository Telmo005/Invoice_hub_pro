'use client';

import Link from 'next/link';
import { FiCheckCircle, FiAlertTriangle, FiClock, FiInfo, FiShield } from 'react-icons/fi';
import { ROUTES } from '@/config/routes';
import { useLicense } from '@/app/providers/LicenseProvider';
import { useAuth } from '@/app/providers/AuthProvider';

interface LicenseStatusBadgeProps {
  variant: 'navbar' | 'menu' | 'hero';
  onNavigate?: () => void;
}

function formatShortDate(dateStr: string | null | undefined): string | null {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString('pt-MZ', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function LicenseStatusBadge({ variant, onNavigate }: LicenseStatusBadgeProps) {
  const { user } = useAuth();
  const { license, evaluated, isLoading } = useLicense();

  if (!user) return null;

  const expiresAt = formatShortDate(license?.data_proxima_cobranca);

  if (variant === 'navbar') {
    if (isLoading && !license) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-400 animate-pulse">
          <span className="w-2 h-2 rounded-full bg-gray-300" />
          Licença...
        </span>
      );
    }

    const styles = evaluated.isActive
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
      : evaluated.isExpired
        ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
        : evaluated.state === 'pending'
          ? 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
          : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200';

    const dot = evaluated.isActive
      ? 'bg-emerald-500'
      : evaluated.isExpired
        ? 'bg-red-500'
        : evaluated.state === 'pending'
          ? 'bg-amber-500'
          : 'bg-slate-400';

    return (
      <Link
        href={ROUTES.SUBSCRIPTION}
        prefetch={false}
        onClick={onNavigate}
        title={
          evaluated.isActive && expiresAt
            ? `${evaluated.label} — ${user.email || ''} (válida até ${expiresAt})`
            : `${evaluated.label}${user.email ? ` — ${user.email}` : ''}`
        }
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap ${styles}`}
      >
        <span className={`w-2 h-2 rounded-full ${dot} ${evaluated.isActive ? 'animate-pulse' : ''}`} />
        <span>{evaluated.shortLabel}</span>
      </Link>
    );
  }

  if (variant === 'hero') {
    if (isLoading && !license) return null;

    const styles = evaluated.isActive
      ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/25'
      : evaluated.isExpired
        ? 'bg-red-500/15 border-red-400/40 text-red-200 hover:bg-red-500/25'
        : evaluated.state === 'pending'
          ? 'bg-amber-500/15 border-amber-400/40 text-amber-200 hover:bg-amber-500/25'
          : 'bg-slate-800/80 border-slate-600 text-slate-200 hover:bg-slate-800';

    const Icon = evaluated.isActive
      ? FiCheckCircle
      : evaluated.isExpired
        ? FiAlertTriangle
        : evaluated.state === 'pending'
          ? FiClock
          : FiInfo;

    const detail = evaluated.isActive
      ? expiresAt
        ? ` • válida até ${expiresAt}`
        : ''
      : evaluated.isExpired
        ? ' • clique para renovar'
        : evaluated.state === 'pending'
          ? ' • a aguardar confirmação'
          : ' • 15 MT/doc ou ative um plano';

    return (
      <Link
        href={ROUTES.SUBSCRIPTION}
        prefetch={false}
        onClick={onNavigate}
        className={`inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs sm:text-sm font-medium backdrop-blur-sm transition-colors mb-5 ${styles}`}
      >
        <Icon className="flex-shrink-0" size={15} />
        <span>
          <strong>{evaluated.label}</strong>
          <span className="opacity-85">{detail}</span>
        </span>
      </Link>
    );
  }

  // variant === 'menu' (inside Navbar user dropdown on desktop & mobile)
  const cardStyles = evaluated.isActive
    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
    : evaluated.isExpired
      ? 'bg-red-50 border-red-200 text-red-900'
      : evaluated.state === 'pending'
        ? 'bg-amber-50 border-amber-200 text-amber-900'
        : 'bg-slate-50 border-slate-200 text-slate-800';

  const Icon = evaluated.isActive
    ? FiCheckCircle
    : evaluated.isExpired
      ? FiAlertTriangle
      : evaluated.state === 'pending'
        ? FiClock
        : FiShield;

  const iconColor = evaluated.isActive
    ? 'text-emerald-600'
    : evaluated.isExpired
      ? 'text-red-600'
      : evaluated.state === 'pending'
        ? 'text-amber-600'
        : 'text-slate-500';

  return (
    <Link
      href={ROUTES.SUBSCRIPTION}
      prefetch={false}
      onClick={onNavigate}
      className={`block mx-2 my-2 p-2.5 rounded-lg border transition-opacity hover:opacity-90 ${cardStyles}`}
    >
      <div className="flex items-start gap-2">
        <Icon className={`${iconColor} mt-0.5 flex-shrink-0`} size={15} />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold leading-tight">
            {isLoading && !license ? 'A verificar licença...' : evaluated.label}
          </p>
          {user.email && (
            <p className="text-[11px] font-mono opacity-80 truncate mt-0.5">{user.email}</p>
          )}
          {evaluated.isActive && expiresAt && (
            <p className="text-[11px] opacity-80 mt-0.5">
              Válida até {expiresAt}
              {evaluated.daysRemaining !== null && evaluated.daysRemaining >= 0
                ? ` (${evaluated.daysRemaining}d)`
                : ''}
            </p>
          )}
          {!evaluated.isActive && !isLoading && (
            <p className="text-[11px] opacity-80 mt-0.5">
              {evaluated.isExpired
                ? 'Renove para retomar acesso ilimitado'
                : evaluated.state === 'pending'
                  ? 'Confirmação de pagamento pendente'
                  : '15 MT/doc — ver planos disponíveis'}
            </p>
          )}
        </div>
      </div>
    </Link>
  );
}
