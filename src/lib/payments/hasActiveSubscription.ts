import { SUBSCRIPTION_GRACE_PERIOD_DAYS, isUnlimitedPlan } from './config';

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

  if (!data || !isUnlimitedPlan(data.plano) || data.status !== 'ativa') return false;

  // Assinatura/licença "ativa" mas já passou da data de expiração/renovação
  // (+ período de tolerância) sem renovação -- não conceder acesso só porque
  // o status ainda não foi atualizado pelo cron.
  if (data.data_proxima_cobranca) {
    const limite = new Date(data.data_proxima_cobranca);
    limite.setDate(limite.getDate() + SUBSCRIPTION_GRACE_PERIOD_DAYS);
    if (limite < new Date()) return false;
  }

  return true;
}
