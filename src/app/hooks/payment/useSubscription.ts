// src/app/hooks/payment/useSubscription.ts
import { useState, useCallback, useEffect } from 'react';
import { useLicense } from '@/app/providers/LicenseProvider';
import type { LicenseState } from '@/lib/payments/licenseStatus';

export type PlanoId = 'mensal' | 'anual' | 'pay_per_documento';
export type SubscriptionStatus = 'ativa' | 'pendente' | 'vencida' | 'cancelada' | null;

export interface PlanPricing {
  valor: number;
  moeda: string;
  valorZar: number;
  duracaoMeses: number;
  label: string;
  descricao: string;
}

export interface SubscriptionData {
  plano: PlanoId;
  status: SubscriptionStatus;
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
  license_state?: LicenseState;
  is_active?: boolean;
  is_expired?: boolean;
  days_remaining?: number | null;
  precos: {
    mensal: PlanPricing;
    anual: PlanPricing;
    pay_per_documento: PlanPricing;
  };
}

// Fase 4 bloco 4e -- mesmo padrão de cache CSRF que usePayment.ts.
let cachedCsrfToken: string | null = null;
const fetchCsrfToken = async (): Promise<string> => {
  if (cachedCsrfToken) return cachedCsrfToken;
  const res = await fetch('/api/auth/csrf', { method: 'GET', credentials: 'include' });
  const data = await res.json();
  const received = data?.csrfToken || data?.token;
  if (typeof received === 'string' && received.length > 10) {
    cachedCsrfToken = received;
    return cachedCsrfToken;
  }
  throw new Error('Falha ao obter CSRF token');
};

const POLL_INTERVAL_MS = 3000;
const MAX_POLL_ATTEMPTS = 100;

export const useSubscription = () => {
  const { refreshLicense } = useLicense();
  const [subscription, setSubscription] = useState<SubscriptionData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [checkoutUrl, setCheckoutUrl] = useState<string | null>(null);

  const refetch = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/subscriptions/me', { credentials: 'include', cache: 'no-store' });
      const data = await res.json();
      if (res.ok && data.success) {
        setSubscription(data.data);
      }
      await refreshLicense();
    } catch {
      setErrorMessage('Erro ao carregar estado da assinatura');
    } finally {
      setIsLoading(false);
    }
  }, [refreshLicense]);

  useEffect(() => {
    refetch();
  }, [refetch]);

  const subscribe = useCallback(async (method: 'mpesa' | 'emola' | 'mkesh' | 'visa_mastercard' | 'payfast', payerPhone?: string) => {
    setIsSubscribing(true);
    setErrorMessage(null);
    // Feedback imediato -- sem isto, o utilizador só via o botão mudar para
    // "Processando..." e mais nada durante o tempo de resposta do CSRF +
    // /api/payments/subscribe (que pode demorar alguns segundos por chamar
    // o gateway), dando a sensação de que o clique não fez nada.
    setSuccessMessage('A iniciar pagamento...');
    setCheckoutUrl(null);

    try {
      const csrfToken = await fetchCsrfToken();
      const res = await fetch('/api/payments/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-csrf-token': csrfToken },
        credentials: 'include',
        body: JSON.stringify({ method, payerPhone })
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error?.message || 'Erro ao iniciar assinatura');
      }

      const { payment_id, checkout_url } = data.data;

      // Só visa_mastercard tem checkout_url (Hosted Checkout) -- mpesa/
      // emola/mkesh confirmam no telemóvel do número indicado, sem nova aba.
      // Tentativa automática de abrir -- funciona em muitos navegadores
      // mesmo depois de um await, mas não é garantido. checkoutUrl fica
      // sempre disponível para um botão "Abrir pagamento" (link clicado
      // diretamente, sempre permitido) -- mesmo ajuste feito em usePayment.ts.
      if (checkout_url) {
        setCheckoutUrl(checkout_url);
        try { window.open(checkout_url, '_blank', 'noopener,noreferrer'); } catch { /* ignore */ }
      }

      setSuccessMessage(
        checkout_url
          ? 'Se a aba de pagamento não abriu sozinha, use o botão abaixo. Aguardando confirmação do pagamento...'
          : 'Confirme o pagamento no seu telemóvel. Aguardando confirmação...'
      );

      // O PaySuite pode entregar um payment.failed prematuro antes do
      // payment.success real para o mesmo pagamento -- um único "falhado"
      // não é definitivo, só desiste se continuar assim depois de mais
      // algumas tentativas (mesmo ajuste feito em usePayment.ts).
      const FALHADO_GRACE_ATTEMPTS = 10;
      let falhadoSeenAtAttempt: number | null = null;

      for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
        await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));
        const statusRes = await fetch(`/api/payments/status/${payment_id}`, { credentials: 'include' });
        const statusData = await statusRes.json();
        if (!statusRes.ok || !statusData.success) continue;

        if (statusData.data.status === 'pago') {
          setSuccessMessage('Assinatura ativada com sucesso!');
          setCheckoutUrl(null);
          await refetch();
          return;
        }
        if (statusData.data.status === 'falhado') {
          if (falhadoSeenAtAttempt === null) {
            falhadoSeenAtAttempt = attempt;
            setSuccessMessage('A confirmar o pagamento com o PaySuite...');
            continue;
          }
          if (attempt - falhadoSeenAtAttempt >= FALHADO_GRACE_ATTEMPTS) {
            setErrorMessage('O pagamento não foi concluído ou foi recusado.');
            setCheckoutUrl(null);
            return;
          }
        }
      }

      setSuccessMessage('O pagamento ainda está a ser processado. Vai receber um email assim que for confirmado.');
    } catch (error) {
      setCheckoutUrl(null);
      setErrorMessage(error instanceof Error ? error.message : 'Erro inesperado ao processar assinatura');
    } finally {
      setIsSubscribing(false);
    }
  }, [refetch]);

  return { subscription, isLoading, isSubscribing, errorMessage, successMessage, checkoutUrl, subscribe, refetch };
};
