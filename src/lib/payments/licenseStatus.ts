import { SUBSCRIPTION_GRACE_PERIOD_DAYS, isUnlimitedPlan } from './config';

export type LicenseState =
  | 'active_annual'
  | 'active_monthly'
  | 'expired'
  | 'pending'
  | 'cancelled'
  | 'pay_per_document';

export interface SubscriptionSnapshot {
  plano?: string | null;
  status?: string | null;
  data_proxima_cobranca?: string | null;
}

export interface EvaluatedLicenseStatus {
  state: LicenseState;
  isActive: boolean;
  isExpired: boolean;
  daysRemaining: number | null;
  label: string;
  shortLabel: string;
}

const MS_PER_DAY = 1000 * 60 * 60 * 24;

function computeDaysRemaining(dataProximaCobranca: string | null | undefined, now: Date): number | null {
  if (!dataProximaCobranca) return null;
  const due = new Date(dataProximaCobranca);
  if (Number.isNaN(due.getTime())) return null;

  const dueUtc = Date.UTC(due.getUTCFullYear(), due.getUTCMonth(), due.getUTCDate());
  const nowUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.ceil((dueUtc - nowUtc) / MS_PER_DAY);
}

/**
 * Single source of truth used by both backend guards (`hasActiveSubscription`,
 * `/api/subscriptions/me`) and UI badges (`Navbar`, `HeroSection`,
 * `/pages/subscription`) to determine whether a user has an active license.
 */
export function evaluateLicenseStatus(
  sub: SubscriptionSnapshot | null | undefined,
  now: Date = new Date()
): EvaluatedLicenseStatus {
  if (!sub || !isUnlimitedPlan(sub.plano)) {
    return {
      state: 'pay_per_document',
      isActive: false,
      isExpired: false,
      daysRemaining: null,
      label: 'Sem licença ativa (pagar por doc.)',
      shortLabel: 'Sem licença',
    };
  }

  const daysRemaining = computeDaysRemaining(sub.data_proxima_cobranca, now);

  if (sub.status === 'ativa') {
    if (sub.data_proxima_cobranca) {
      const limite = new Date(sub.data_proxima_cobranca);
      if (!Number.isNaN(limite.getTime())) {
        limite.setDate(limite.getDate() + SUBSCRIPTION_GRACE_PERIOD_DAYS);
        if (limite < now) {
          return {
            state: 'expired',
            isActive: false,
            isExpired: true,
            daysRemaining: daysRemaining !== null && daysRemaining < 0 ? daysRemaining : 0,
            label: sub.plano === 'anual' ? 'Licença anual expirada' : 'Assinatura mensal expirada',
            shortLabel: 'Expirada',
          };
        }
      }
    }

    const isAnual = sub.plano === 'anual';
    return {
      state: isAnual ? 'active_annual' : 'active_monthly',
      isActive: true,
      isExpired: false,
      daysRemaining,
      label: isAnual ? 'Licença Anual Ativa' : 'Plano Mensal Ativo',
      shortLabel: isAnual ? 'Licença Ativa' : 'Plano Ativo',
    };
  }

  if (sub.status === 'vencida') {
    return {
      state: 'expired',
      isActive: false,
      isExpired: true,
      daysRemaining,
      label: sub.plano === 'anual' ? 'Licença anual expirada' : 'Assinatura mensal expirada',
      shortLabel: 'Expirada',
    };
  }

  if (sub.status === 'pendente') {
    return {
      state: 'pending',
      isActive: false,
      isExpired: false,
      daysRemaining: null,
      label: 'Ativação pendente',
      shortLabel: 'Pendente',
    };
  }

  if (sub.status === 'cancelada') {
    return {
      state: 'cancelled',
      isActive: false,
      isExpired: false,
      daysRemaining: null,
      label: 'Licença cancelada',
      shortLabel: 'Cancelada',
    };
  }

  return {
    state: 'pay_per_document',
    isActive: false,
    isExpired: false,
    daysRemaining: null,
    label: 'Sem licença ativa (pagar por doc.)',
    shortLabel: 'Sem licença',
  };
}
