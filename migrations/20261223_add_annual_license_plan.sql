-- Adiciona suporte ao plano de Licença Anual (USD 72 / 12 meses) lado a
-- lado com os planos existentes (mensal 250 MZN e pay_per_documento 15 MZN),
-- bem como colunas auditáveis para registar activações manuais/Pocketsflow.

BEGIN;

-- Atualizar CHECK constraint de subscriptions.plano para incluir 'anual'
DO $$
DECLARE
  v_constraint_name TEXT;
BEGIN
  SELECT con.conname INTO v_constraint_name
  FROM pg_constraint con
  JOIN pg_class rel ON rel.oid = con.conrelid
  JOIN pg_attribute att ON att.attrelid = rel.oid AND att.attnum = ANY(con.conkey)
  WHERE rel.relname = 'subscriptions' AND att.attname = 'plano' AND con.contype = 'c';

  IF v_constraint_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE subscriptions DROP CONSTRAINT %I', v_constraint_name);
  END IF;
END $$;

ALTER TABLE subscriptions ADD CONSTRAINT subscriptions_plano_check
  CHECK (plano IN ('mensal', 'anual', 'pay_per_documento'));

-- Campos de licença e auditoria para activaões (Pocketsflow / manual / PaySuite)
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS valor_plano NUMERIC;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS license_key TEXT;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS payment_reference TEXT;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS payment_gateway TEXT
  CHECK (payment_gateway IN ('paysuite', 'pocketsflow', 'manual'));
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS activated_at TIMESTAMPTZ;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS activated_by TEXT;
ALTER TABLE subscriptions ADD COLUMN IF NOT EXISTS activation_notes TEXT;

-- Índices úteis para pesquisa e unicidade da chave de licença
CREATE UNIQUE INDEX IF NOT EXISTS idx_subscriptions_license_key
  ON subscriptions(license_key)
  WHERE license_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_subscriptions_payment_reference
  ON subscriptions(payment_reference)
  WHERE payment_reference IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_subscriptions_plano
  ON subscriptions(plano);

COMMIT;

