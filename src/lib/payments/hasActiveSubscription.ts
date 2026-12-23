import { evaluateLicenseStatus } from './licenseStatus';

// Fase 4 (docs/auditoria-inicial.md): utilizadores sem plano ilimitado
// ativo ('mensal' ou 'anual') -- o default, ausência de linha em
// `subscriptions`, já significa pay_per_documento -- não podem criar
// documentos diretamente; têm de passar por /api/payments/checkout, que só
// cria o documento depois do PaySuite confirmar o pagamento avulso via webhook.
export async function hasActiveSubscription(supabase: any, userId: string): Promise<boolean> {
  const { data } = await supabase
    .from('subscriptions')
    .select('plano, status, data_proxima_cobranca')
    .eq('user_id', userId)
    .maybeSingle();

  return evaluateLicenseStatus(data).isActive;
}
