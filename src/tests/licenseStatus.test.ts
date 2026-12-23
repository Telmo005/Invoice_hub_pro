import { describe, expect, it } from 'vitest';
import { evaluateLicenseStatus } from '@/lib/payments/licenseStatus';

describe('evaluateLicenseStatus', () => {
  const now = new Date('2026-12-23T12:00:00Z');

  it('returns pay_per_document when there is no subscription row', () => {
    const result = evaluateLicenseStatus(null, now);
    expect(result.state).toBe('pay_per_document');
    expect(result.isActive).toBe(false);
    expect(result.isExpired).toBe(false);
    expect(result.shortLabel).toBe('Sem licença');
  });

  it('returns active_annual when annual license is active and valid', () => {
    const result = evaluateLicenseStatus(
      { plano: 'anual', status: 'ativa', data_proxima_cobranca: '2027-12-23' },
      now
    );
    expect(result.state).toBe('active_annual');
    expect(result.isActive).toBe(true);
    expect(result.isExpired).toBe(false);
    expect(result.daysRemaining).toBe(365);
    expect(result.label).toBe('Licença Anual Ativa');
  });

  it('returns active_monthly when monthly subscription is active and valid', () => {
    const result = evaluateLicenseStatus(
      { plano: 'mensal', status: 'ativa', data_proxima_cobranca: '2027-01-23' },
      now
    );
    expect(result.state).toBe('active_monthly');
    expect(result.isActive).toBe(true);
    expect(result.isExpired).toBe(false);
    expect(result.daysRemaining).toBe(31);
  });

  it('marks ativa subscription as expired when due date has passed', () => {
    const result = evaluateLicenseStatus(
      { plano: 'anual', status: 'ativa', data_proxima_cobranca: '2026-12-20' },
      now
    );
    expect(result.state).toBe('expired');
    expect(result.isActive).toBe(false);
    expect(result.isExpired).toBe(true);
  });

  it('handles vencida status', () => {
    const result = evaluateLicenseStatus(
      { plano: 'mensal', status: 'vencida', data_proxima_cobranca: '2026-12-01' },
      now
    );
    expect(result.state).toBe('expired');
    expect(result.isActive).toBe(false);
    expect(result.isExpired).toBe(true);
  });

  it('handles pendente and cancelada statuses', () => {
    expect(evaluateLicenseStatus({ plano: 'mensal', status: 'pendente' }, now).state).toBe('pending');
    expect(evaluateLicenseStatus({ plano: 'anual', status: 'cancelada' }, now).state).toBe('cancelled');
  });
});
