'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/app/providers/AuthProvider';
import { evaluateLicenseStatus, type EvaluatedLicenseStatus } from '@/lib/payments/licenseStatus';

export type LicensePlanId = 'mensal' | 'anual' | 'pay_per_documento';
export type LicenseDbStatus = 'ativa' | 'pendente' | 'vencida' | 'cancelada' | null;

export interface LicenseSummary {
  plano: LicensePlanId;
  status: LicenseDbStatus;
  valor_mensal: number | null;
  valor_plano: number | null;
  moeda: string | null;
  data_inicio: string | null;
  data_proxima_cobranca: string | null;
  bloqueado_em: string | null;
  license_key: string | null;
  payment_reference: string | null;
  payment_gateway: 'paysuite' | 'pocketsflow' | 'manual' | null;
  activated_at: string | null;
  license_state?: EvaluatedLicenseStatus['state'];
  is_active?: boolean;
  is_expired?: boolean;
  days_remaining?: number | null;
  precos?: {
    mensal: { valor: number; moeda: string; valorZar: number; duracaoMeses: number; label: string; descricao: string };
    anual: { valor: number; moeda: string; valorZar: number; duracaoMeses: number; label: string; descricao: string };
    pay_per_documento: { valor: number; moeda: string; valorZar: number; duracaoMeses: number; label: string; descricao: string };
  };
}

interface LicenseContextValue {
  license: LicenseSummary | null;
  evaluated: EvaluatedLicenseStatus;
  isLoading: boolean;
  refreshLicense: () => Promise<void>;
}

const DEFAULT_EVALUATED = evaluateLicenseStatus(null);

const LicenseContext = createContext<LicenseContextValue>({
  license: null,
  evaluated: DEFAULT_EVALUATED,
  isLoading: false,
  refreshLicense: async () => {},
});

export default function LicenseProvider({ children }: { children: React.ReactNode }) {
  const { user, isLoading: authLoading } = useAuth();
  const [license, setLicense] = useState<LicenseSummary | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const lastFetchedUserIdRef = useRef<string | null>(null);

  const refreshLicense = useCallback(async () => {
    if (!user?.id) {
      setLicense(null);
      setIsLoading(false);
      lastFetchedUserIdRef.current = null;
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch('/api/subscriptions/me', {
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.success && json.data) {
        setLicense(json.data);
      }
    } catch {
      // Silently preserve previous state so navigation never breaks on transient network issues
    } finally {
      setIsLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (authLoading) return;
    if (!user?.id) {
      setLicense(null);
      setIsLoading(false);
      lastFetchedUserIdRef.current = null;
      return;
    }
    if (lastFetchedUserIdRef.current === user.id) return;
    lastFetchedUserIdRef.current = user.id;
    refreshLicense();
  }, [authLoading, user?.id, refreshLicense]);

  const evaluated = useMemo(() => evaluateLicenseStatus(license), [license]);

  const value = useMemo(
    () => ({ license, evaluated, isLoading, refreshLicense }),
    [license, evaluated, isLoading, refreshLicense]
  );

  return <LicenseContext.Provider value={value}>{children}</LicenseContext.Provider>;
}

export function useLicense() {
  return useContext(LicenseContext);
}
