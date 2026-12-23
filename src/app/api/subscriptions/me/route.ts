import { NextRequest, NextResponse } from 'next/server';
import { supabaseServer } from '@/lib/supabase-server';
import { withApiGuard } from '@/lib/api/guard';
import { PLANS } from '@/lib/payments/config';
import { evaluateLicenseStatus } from '@/lib/payments/licenseStatus';

// Fase 4 bloco 4e: estado da assinatura do utilizador autenticado, para a
// página /pages/subscription e indicadores globais de licença na app.
// Ausência de linha em `subscriptions` (default) devolve o plano
// pay_per_documento explicitamente -- não é um erro.
export const GET = withApiGuard(async (_request: NextRequest, { user }) => {
  const supabase = await supabaseServer();

  const { data } = await supabase
    .from('subscriptions')
    .select('plano, status, valor_mensal, valor_plano, moeda, data_inicio, data_proxima_cobranca, bloqueado_em, license_key, payment_reference, payment_gateway, activated_at')
    .eq('user_id', user.id)
    .maybeSingle();

  const evaluated = evaluateLicenseStatus(data);

  if (!data) {
    return NextResponse.json({
      success: true,
      data: {
        plano: 'pay_per_documento',
        status: null,
        valor_mensal: null,
        valor_plano: null,
        moeda: null,
        data_inicio: null,
        data_proxima_cobranca: null,
        bloqueado_em: null,
        license_key: null,
        payment_reference: null,
        payment_gateway: null,
        activated_at: null,
        license_state: evaluated.state,
        is_active: evaluated.isActive,
        is_expired: evaluated.isExpired,
        days_remaining: evaluated.daysRemaining,
        precos: PLANS
      }
    });
  }

  return NextResponse.json({
    success: true,
    data: {
      ...data,
      license_state: evaluated.state,
      is_active: evaluated.isActive,
      is_expired: evaluated.isExpired,
      days_remaining: evaluated.daysRemaining,
      precos: PLANS
    }
  });
}, { auth: true, rate: { limit: 60, intervalMs: 60_000 }, auditAction: 'subscription_status' });
