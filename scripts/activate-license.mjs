#!/usr/bin/env node
/**
 * Activates a real user license/subscription in Supabase with an auditable
 * license key, real activation timestamp (NOW()), entry in system_logs, and
 * optional Gmail confirmation email.
 *
 * Usage:
 *   node scripts/activate-license.mjs --email cliente@exemplo.com --plan anual --gateway pocketsflow --payment-ref TXN-123 --send-email
 *   node scripts/activate-license.mjs --email cliente@exemplo.com --plan anual --dry-run
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import nodemailer from 'nodemailer';

const PLAN_DEFAULTS = {
  anual: { valor: 72, moeda: 'USD', duracaoMeses: 12, label: 'Licença Anual (12 meses)' },
  mensal: { valor: 250, moeda: 'MZN', duracaoMeses: 1, label: 'Assinatura Mensal' },
};

const ALLOWED_GATEWAYS = new Set(['pocketsflow', 'manual', 'paysuite']);

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith('--')) {
      args[key] = true;
    } else {
      args[key] = next;
      i++;
    }
  }
  return args;
}

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  return Object.fromEntries(
    fs
      .readFileSync(filePath, 'utf8')
      .split(/\r?\n/)
      .filter((line) => line && !line.trim().startsWith('#') && line.includes('='))
      .map((line) => {
        const idx = line.indexOf('=');
        const key = line.slice(0, idx).trim();
        let value = line.slice(idx + 1).trim();
        if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
          value = value.slice(1, -1);
        }
        return [key, value];
      })
  );
}

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function generateLicenseKey(year) {
  const seg = () => crypto.randomBytes(2).toString('hex').toUpperCase();
  return `IHP-${year}-${seg()}-${seg()}-${seg()}`;
}

function addMonthsIsoDate(baseDate, months) {
  const d = new Date(baseDate.getTime());
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

function formatPtDate(dateStr) {
  return new Date(dateStr).toLocaleDateString('pt-MZ', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const email = typeof args.email === 'string' ? args.email.trim().toLowerCase() : '';
  const plan = typeof args.plan === 'string' ? args.plan.trim().toLowerCase() : 'anual';
  const gateway = typeof args.gateway === 'string' ? args.gateway.trim().toLowerCase() : 'pocketsflow';
  const paymentRef = typeof args['payment-ref'] === 'string' ? args['payment-ref'].trim() : null;
  const notes = typeof args.notes === 'string' ? args.notes.trim() : null;
  const dryRun = Boolean(args['dry-run']);
  const sendEmail = Boolean(args['send-email']);

  if (!email || !email.includes('@')) {
    console.error('Erro: informe --email <email-do-cliente>.');
    process.exit(1);
  }
  if (!PLAN_DEFAULTS[plan]) {
    console.error('Erro: --plan deve ser "anual" ou "mensal".');
    process.exit(1);
  }
  if (!ALLOWED_GATEWAYS.has(gateway)) {
    console.error('Erro: --gateway deve ser "pocketsflow", "manual" ou "paysuite".');
    process.exit(1);
  }

  const defaults = PLAN_DEFAULTS[plan];
  const amount = args.amount !== undefined ? Number(args.amount) : defaults.valor;
  const currency = typeof args.currency === 'string' ? args.currency.trim().toUpperCase() : defaults.moeda;
  if (!Number.isFinite(amount) || amount <= 0) {
    console.error('Erro: --amount deve ser um número positivo.');
    process.exit(1);
  }

  const env = { ...loadEnvFile(path.join(process.cwd(), '.env')), ...process.env };
  const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('Erro: NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY são obrigatórios.');
    process.exit(1);
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  // Locate user in Supabase Auth (paginate safely)
  let user = null;
  let page = 1;
  while (!user) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) {
      console.error('Erro ao procurar utilizador:', error.message);
      process.exit(1);
    }
    user = data.users.find((u) => (u.email || '').toLowerCase() === email) || null;
    if (data.users.length < 200) break;
    page++;
  }

  if (!user) {
    console.error(`Erro: nenhuma conta encontrada no Supabase Auth para ${email}.`);
    process.exit(1);
  }

  const now = new Date();
  const dataInicio = now.toISOString().slice(0, 10);
  const dataExpiracao = addMonthsIsoDate(now, defaults.duracaoMeses);
  const licenseKey = generateLicenseKey(now.getUTCFullYear());

  const payload = {
    user_id: user.id,
    plano: plan,
    status: 'ativa',
    valor_mensal: plan === 'mensal' ? amount : 250,
    valor_plano: amount,
    moeda: currency,
    data_inicio: dataInicio,
    data_proxima_cobranca: dataExpiracao,
    data_cancelamento: null,
    bloqueado_em: null,
    lembrete_enviado_em: null,
    license_key: licenseKey,
    payment_reference: paymentRef,
    payment_gateway: gateway,
    activated_at: now.toISOString(),
    activated_by: 'Telmo Augusto Sigauque Junior',
    activation_notes: notes,
  };

  console.log('Utilizador encontrado:', { id: user.id, email: user.email, name: user.user_metadata?.full_name || null });
  console.log('Registo de activação:', JSON.stringify(payload, null, 2));

  if (dryRun) {
    console.log('\n[DRY RUN] Nenhuma alteração foi gravada e nenhum email foi enviado.');
    return;
  }

  const { data: existing, error: existingErr } = await supabase
    .from('subscriptions')
    .select('id')
    .eq('user_id', user.id)
    .maybeSingle();

  if (existingErr) {
    console.error('Erro ao consultar subscriptions:', existingErr.message);
    process.exit(1);
  }

  let subId;
  if (existing) {
    const { data: updated, error: updateErr } = await supabase
      .from('subscriptions')
      .update(payload)
      .eq('id', existing.id)
      .select('id')
      .single();
    if (updateErr) {
      console.error('Erro ao atualizar subscription (já aplicou a migration 20261223_add_annual_license_plan.sql?):', updateErr.message);
      process.exit(1);
    }
    subId = updated.id;
  } else {
    const { data: inserted, error: insertErr } = await supabase
      .from('subscriptions')
      .insert(payload)
      .select('id')
      .single();
    if (insertErr) {
      console.error('Erro ao criar subscription (já aplicou a migration 20261223_add_annual_license_plan.sql?):', insertErr.message);
      process.exit(1);
    }
    subId = inserted.id;
  }

  const { error: logErr } = await supabase.from('system_logs').insert({
    user_id: user.id,
    level: 'audit',
    action: 'manual_license_activation',
    resource_type: 'subscription',
    resource_id: subId,
    message: `${defaults.label} ativada para ${user.email} (${licenseKey})`,
    details: {
      plano: plan,
      valor: amount,
      moeda: currency,
      gateway,
      payment_reference: paymentRef,
      license_key: licenseKey,
      data_inicio: dataInicio,
      data_proxima_cobranca: dataExpiracao,
      activated_by: 'Telmo Augusto Sigauque Junior',
      notes,
    },
  });

  if (logErr) {
    console.warn('Aviso: licença ativada, mas falha ao gravar system_logs:', logErr.message);
  }

  console.log(`\nLicença ativada com sucesso! subscription_id=${subId}, license_key=${licenseKey}`);

  if (sendEmail) {
    if (!env.GMAIL_USER || !env.GMAIL_APP_PASSWORD) {
      console.error('Aviso: GMAIL_USER / GMAIL_APP_PASSWORD não configurados; email não enviado.');
      return;
    }

    const baseUrl = (env.NEXT_PUBLIC_APP_URL || 'https://invoice-hub-pro.vercel.app').replace(/\/$/, '');
    const loginUrl = `${baseUrl}/login`;
    const subscriptionUrl = `${baseUrl}/pages/subscription`;
    const customerLabel = escapeHtml(user.user_metadata?.full_name || user.email);

    const html = `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"></head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Inter','Segoe UI',system-ui,sans-serif;color:#1f2937;">
  <div style="max-width:600px;margin:0 auto;background:#ffffff;">
    <div style="background:linear-gradient(135deg,#1e40af 0%,#3b82f6 100%);color:white;padding:32px 30px;text-align:center;">
      <div style="font-size:22px;font-weight:700;">Invoice Hub Pro</div>
      <h1 style="font-size:22px;font-weight:600;margin:12px 0 0 0;">Sua ${escapeHtml(defaults.label)} está ativa</h1>
    </div>
    <div style="padding:32px 30px;">
      <p style="font-size:15px;color:#4b5563;line-height:1.6;">
        Olá <strong>${customerLabel}</strong>,<br><br>
        A sua <strong>${escapeHtml(defaults.label)}</strong> no Invoice Hub Pro foi <strong>ativada com sucesso</strong> e já tem acesso completo à criação de faturas, cotações e recibos.
      </p>
      <table style="width:100%;border-collapse:collapse;background:#f8fafc;border:1px solid #e5e7eb;margin:20px 0;font-size:14px;">
        <tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Conta ativada</td><td style="padding:10px 14px;font-weight:600;border-bottom:1px solid #e5e7eb;">${escapeHtml(user.email)}</td></tr>
        <tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Plano</td><td style="padding:10px 14px;font-weight:600;border-bottom:1px solid #e5e7eb;">${escapeHtml(defaults.label)}</td></tr>
        <tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Valor</td><td style="padding:10px 14px;font-weight:600;border-bottom:1px solid #e5e7eb;">${escapeHtml(currency)} ${escapeHtml(amount.toFixed(2))}</td></tr>
        <tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Chave de licença</td><td style="padding:10px 14px;font-family:monospace;font-weight:600;border-bottom:1px solid #e5e7eb;">${escapeHtml(licenseKey)}</td></tr>
        ${paymentRef ? `<tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Referência do pagamento</td><td style="padding:10px 14px;font-family:monospace;font-weight:600;border-bottom:1px solid #e5e7eb;">${escapeHtml(paymentRef)}</td></tr>` : ''}
        <tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Data de início</td><td style="padding:10px 14px;font-weight:600;border-bottom:1px solid #e5e7eb;">${escapeHtml(formatPtDate(dataInicio))}</td></tr>
        <tr><td style="padding:10px 14px;color:#6b7280;">Válida até</td><td style="padding:10px 14px;font-weight:600;">${escapeHtml(formatPtDate(dataExpiracao))}</td></tr>
      </table>
      <div style="text-align:center;margin:28px 0;">
        <a href="${loginUrl}" style="display:inline-block;background:#2563eb;color:white;padding:14px 28px;text-decoration:none;border-radius:8px;font-weight:600;font-size:15px;">Aceder ao Invoice Hub Pro</a>
      </div>
      <p style="font-size:13px;color:#6b7280;">Pode consultar os detalhes da licença a qualquer momento em <a href="${subscriptionUrl}" style="color:#2563eb;">${escapeHtml(subscriptionUrl)}</a>.</p>
    </div>
    <div style="text-align:center;padding:24px 30px;background:#f8fafc;border-top:1px solid #e5e7eb;color:#6b7280;font-size:13px;">
      <p style="margin:4px 0;"><strong>Invoice Hub Pro</strong> — Telmo Augusto Sigauque Junior</p>
      <p style="margin:4px 0;">Suporte: telmo.sigauquejr@gmail.com | WhatsApp: +258 84 201 0505</p>
    </div>
  </div>
</body>
</html>`;

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD },
    });

    await transporter.sendMail({
      from: `"Invoice Hub Pro" <${env.GMAIL_USER}>`,
      to: user.email,
      subject: `${defaults.label} ativada — Invoice Hub Pro (${licenseKey})`,
      html,
    });

    console.log(`Email de ativação enviado para ${user.email}`);
  }
}

main().catch((err) => {
  console.error('Erro inesperado:', err.message);
  process.exit(1);
});

