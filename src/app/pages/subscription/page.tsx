'use client';

import Navbar from '@/app/components/layout/sections/Navbar';
import { useSubscription } from '@/app/hooks/payment/useSubscription';
import { useAuth } from '@/app/providers/AuthProvider';
import { PaymentMethodPicker } from '@/app/components/payment/PaymentMethodPicker';
import { FiCheckCircle, FiAlertTriangle, FiInfo, FiExternalLink, FiArrowRight, FiClock } from 'react-icons/fi';
import { FaSpinner, FaCheck, FaExclamationTriangle, FaExternalLinkAlt } from 'react-icons/fa';
import React, { useState } from 'react';
import { MOBILE_MONEY_METHODS, normalizeMozambiquePhone } from '@/lib/payments/phone';
import { PLANS } from '@/lib/payments/config';
import { evaluateLicenseStatus } from '@/lib/payments/licenseStatus';

// Migração PayGate -> Debito Pay: 'credit_card' passou a 'visa_mastercard' e
// volta a ficar disponível (o bloqueio 422 era específico da conta PaySuite
// antiga) -- ver mesma nota em usePayment.ts. mKesh e payfast são novos.
const METHOD_OPTIONS = [
  { id: 'mpesa', name: 'M-Pesa', description: 'Confirmação instantânea' },
  { id: 'emola', name: 'e-Mola', description: 'Confirmação em alguns segundos' },
  { id: 'mkesh', name: 'mKesh', description: 'Confirmação em alguns segundos' },
  { id: 'visa_mastercard', name: 'Visa / Mastercard', description: 'Pagamento com cartão, até 1-2 dias úteis' },
  { id: 'payfast', name: 'PayFast (ZAR)', description: `Cartão/EFT em Rand -- R${PLANS.mensal.valorZar.toFixed(2)}/mês` }
];

export default function SubscriptionPage() {
  const { user } = useAuth();
  const { subscription, isLoading, isSubscribing, errorMessage, successMessage, checkoutUrl, subscribe } = useSubscription();
  const [selectedMethod, setSelectedMethod] = useState<string | null>('mpesa');
  const [contactNumber, setContactNumber] = useState('');
  const [phoneError, setPhoneError] = useState<string | null>(null);
  const needsPhone = selectedMethod ? (MOBILE_MONEY_METHODS as string[]).includes(selectedMethod) : false;

  const handleSubscribeClick = () => {
    if (!selectedMethod) return;
    setPhoneError(null);

    if (needsPhone) {
      const normalized = normalizeMozambiquePhone(contactNumber);
      if (!normalized) {
        setPhoneError('Número de telefone inválido (use o formato 84XXXXXXX)');
        return;
      }
      subscribe(selectedMethod as 'mpesa' | 'emola' | 'mkesh', normalized);
      return;
    }

    subscribe(selectedMethod as 'visa_mastercard' | 'payfast');
  };

  const evaluated = evaluateLicenseStatus(subscription);
  const isMensal = subscription?.plano === 'mensal';
  const isAnual = subscription?.plano === 'anual';
  const isUnlimited = isMensal || isAnual;
  const isAtiva = evaluated.isActive;
  const isVencida = evaluated.isExpired;
  const isPendente = evaluated.state === 'pending';

  const bannerSubtitle = isAtiva
    ? isAnual
      ? 'A sua licença anual está ativa -- crie documentos sem limites durante 12 meses.'
      : 'A sua assinatura mensal está ativa -- crie documentos sem limites.'
    : isVencida
      ? isAnual
        ? 'A sua licença anual expirou. Renove para recuperar o acesso ilimitado.'
        : 'A sua assinatura expirou. Renove para recuperar o acesso ilimitado.'
      : isPendente
        ? 'O seu pagamento está a ser confirmado. Assim que concluir, a licença ficará ativa automaticamente.'
        : 'Assine o plano mensal ou ative a licença anual e crie faturas, cotações e recibos sem limites.';

  const formatDate = (value: string | null | undefined) =>
    value
      ? new Date(value).toLocaleDateString('pt-MZ', { day: '2-digit', month: 'long', year: 'numeric' })
      : '-';

  const gatewayLabel = (gw: string | null | undefined) => {
    if (gw === 'pocketsflow') return 'Pocketsflow';
    if (gw === 'paysuite') return 'PaySuite / Debito Pay';
    if (gw === 'manual') return 'Ativação manual';
    return '-';
  };

  return (
    <div style={{ backgroundColor: '#f8f9fa', minHeight: '100vh' }}>
      <Navbar />
      <div className="py-3 border-top border-bottom border-2" />
      <div className="max-w-2xl mx-auto px-4 py-6">
        <div className="mb-6 p-6 bg-blue-50 rounded-2xl">
          <h1 className="text-2xl font-bold text-gray-900 mb-1">A minha assinatura</h1>
          <p className="text-sm text-blue-600 font-medium">{bannerSubtitle}</p>
          {user?.email && (
            <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-gray-700 bg-white/80 border border-blue-100 rounded-full px-3 py-1">
              <span className="text-gray-400">Conta associada:</span>
              <span className="font-mono text-gray-900">{user.email}</span>
            </p>
          )}
        </div>

        {isLoading && (
          <div className="text-center py-16 text-gray-500">Carregando estado da assinatura...</div>
        )}

        {!isLoading && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl shadow-sm p-6">
              {isAtiva && (
                <div className="space-y-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center flex-shrink-0">
                      <FiCheckCircle className="text-green-600" size={22} />
                    </div>
                    <div>
                      <p className="font-semibold text-gray-800">
                        {isAnual ? 'Licença anual ativa (12 meses)' : 'Assinatura mensal ativa'}
                      </p>
                      <p className="text-sm text-gray-500 mt-0.5">
                        {isAnual ? 'Válida até: ' : 'Próxima renovação: '}
                        {formatDate(subscription?.data_proxima_cobranca)}
                        {evaluated.daysRemaining !== null && evaluated.daysRemaining >= 0 && (
                          <span className="ml-2 inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800">
                            {evaluated.daysRemaining} dias restantes
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {isAnual && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4 border-t border-gray-100 text-sm">
                      {user?.email && (
                        <div className="sm:col-span-2">
                          <span className="block text-xs font-medium text-gray-400 uppercase tracking-wide">E-mail da conta licenciada</span>
                          <span className="font-mono text-xs font-semibold text-gray-800 bg-gray-100 px-2 py-1 rounded inline-block mt-0.5">
                            {user.email}
                          </span>
                        </div>
                      )}
                      <div>
                        <span className="block text-xs font-medium text-gray-400 uppercase tracking-wide">Plano</span>
                        <span className="font-medium text-gray-800">Licença Anual ({subscription?.moeda || 'USD'} {subscription?.valor_plano ?? subscription?.precos.anual.valor}/ano)</span>
                      </div>
                      <div>
                        <span className="block text-xs font-medium text-gray-400 uppercase tracking-wide">Origem do pagamento</span>
                        <span className="font-medium text-gray-800">{gatewayLabel(subscription?.payment_gateway)}</span>
                      </div>
                      <div>
                        <span className="block text-xs font-medium text-gray-400 uppercase tracking-wide">Data de início</span>
                        <span className="font-medium text-gray-800">{formatDate(subscription?.data_inicio || subscription?.activated_at)}</span>
                      </div>
                      <div>
                        <span className="block text-xs font-medium text-gray-400 uppercase tracking-wide">Data de expiração</span>
                        <span className="font-medium text-gray-800">{formatDate(subscription?.data_proxima_cobranca)}</span>
                      </div>
                      {subscription?.license_key && (
                        <div>
                          <span className="block text-xs font-medium text-gray-400 uppercase tracking-wide">Chave de licença</span>
                          <span className="font-mono text-xs font-semibold text-gray-800 bg-gray-100 px-2 py-1 rounded inline-block mt-0.5">
                            {subscription.license_key}
                          </span>
                        </div>
                      )}
                      {subscription?.payment_reference && (
                        <div>
                          <span className="block text-xs font-medium text-gray-400 uppercase tracking-wide">Referência do pagamento</span>
                          <span className="font-mono text-xs font-semibold text-gray-800 bg-gray-100 px-2 py-1 rounded inline-block mt-0.5">
                            {subscription.payment_reference}
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {isVencida && (
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                    <FiAlertTriangle className="text-amber-600" size={22} />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-800">
                      {isAnual ? 'A sua licença anual expirou' : 'A sua assinatura expirou'}
                    </p>
                    <p className="text-sm text-gray-500 mt-0.5">
                      A criação direta de documentos está bloqueada até renovar.
                    </p>
                  </div>
                </div>
              )}

              {isPendente && (
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-amber-100 flex items-center justify-center flex-shrink-0">
                    <FiClock className="text-amber-600" size={22} />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-800">Ativação pendente</p>
                    <p className="text-sm text-gray-500 mt-0.5">
                      Ainda não existe uma licença ativa para esta conta. Conclua o pagamento abaixo ou contacte o suporte se já efetuou o pagamento.
                    </p>
                  </div>
                </div>
              )}

              {!isUnlimited && !isPendente && (
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center flex-shrink-0">
                    <FiInfo className="text-blue-600" size={22} />
                  </div>
                  <div>
                    <p className="font-semibold text-gray-800">Plano atual: pagar por documento</p>
                    <p className="text-sm text-gray-500 mt-0.5">
                      {subscription?.precos.pay_per_documento.valor} {subscription?.precos.pay_per_documento.moeda} por documento gerado
                    </p>
                  </div>
                </div>
              )}

              {!isAtiva && (
                <>
                  <div className="flex items-end justify-between mt-5 pt-4 border-t border-gray-100">
                    <div>
                      <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">Plano mensal</div>
                      <div className="text-sm text-gray-600">Documentos ilimitados</div>
                    </div>
                    <div className="text-right">
                      <div className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-1">Valor</div>
                      <div className="text-2xl font-bold text-green-600">
                        {subscription?.precos.mensal.valor} {subscription?.precos.mensal.moeda}
                        <span className="text-sm font-medium text-gray-400">/mês</span>
                      </div>
                    </div>
                  </div>

                  {!isUnlimited && subscription?.precos.pay_per_documento && (
                    <p className="mt-3 text-xs text-gray-400">
                      A pagar por documento? Continuas a poder, a {subscription.precos.pay_per_documento.valor} {subscription.precos.pay_per_documento.moeda}/documento -- o plano mensal compensa a partir de{' '}
                      {Math.ceil(Number(subscription.precos.mensal.valor) / Number(subscription.precos.pay_per_documento.valor))} documentos/mês.
                    </p>
                  )}
                </>
              )}
            </div>

            {!isAtiva && (
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <h5 className="font-semibold text-gray-800 text-base mb-4">Escolha como prefere pagar</h5>

                <div className="mb-5">
                  <PaymentMethodPicker
                    methods={METHOD_OPTIONS}
                    selectedMethod={selectedMethod}
                    onSelect={setSelectedMethod}
                  />
                </div>

                <div className="space-y-4">
                  {needsPhone && (
                    <div>
                      <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1.5">
                        Número a debitar
                      </label>
                      <input
                        type="tel"
                        inputMode="tel"
                        placeholder="84XXXXXXX"
                        value={contactNumber}
                        onChange={(e) => setContactNumber(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-400 focus:border-transparent"
                      />
                      {phoneError && <p className="mt-1.5 text-xs text-red-600">{phoneError}</p>}
                    </div>
                  )}

                  <div className="flex items-start gap-3 bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
                    <FiExternalLink className="text-blue-400 mt-0.5 flex-shrink-0" />
                    <p className="text-sm text-blue-700">
                      {selectedMethod === 'visa_mastercard' || selectedMethod === 'payfast'
                        ? 'Vai abrir uma nova aba para concluir o pagamento com segurança. Pode demorar até 1-2 dias úteis a confirmar -- vai receber um email assim que estiver pronto.'
                        : `Vamos enviar um pedido de confirmação para ${contactNumber || 'o número indicado'}. Confirme o pagamento no seu telemóvel quando for solicitado.`}
                    </p>
                  </div>

                  {errorMessage && (
                    <div className="flex items-center gap-2 text-sm text-red-600">
                      <FaExclamationTriangle className="text-red-500 flex-shrink-0" />
                      <span>{errorMessage}</span>
                    </div>
                  )}

                  {successMessage && !errorMessage && (
                    <div className="flex items-center gap-2 text-sm text-blue-600">
                      <FaCheck className="text-blue-500 flex-shrink-0" />
                      <span>{successMessage}</span>
                    </div>
                  )}

                  <button
                    onClick={handleSubscribeClick}
                    disabled={isSubscribing || !selectedMethod}
                    className="w-full bg-green-600 hover:bg-green-700 text-white py-3.5 px-4 rounded-xl font-semibold flex items-center justify-center disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0 text-base transition-all duration-200 shadow-lg shadow-green-500/25 hover:-translate-y-0.5"
                  >
                    {isSubscribing ? (
                      <>
                        <FaSpinner className="animate-spin mr-2" />
                        Processando...
                      </>
                    ) : (
                      <>
                        {isVencida ? 'Renovar' : 'Assinar'} (
                        {selectedMethod === 'payfast'
                          ? `R${subscription?.precos.mensal.valorZar.toFixed(2)}`
                          : `${subscription?.precos.mensal.valor} ${subscription?.precos.mensal.moeda}`}
                        /mês)
                        <FiArrowRight className="ml-2" />
                      </>
                    )}
                  </button>

                  {checkoutUrl && (
                    <a
                      href={checkoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full bg-white border-2 border-blue-500 text-blue-600 hover:bg-blue-50 py-3.5 px-4 rounded-xl font-semibold flex items-center justify-center text-base transition-colors"
                    >
                      <FaExternalLinkAlt className="mr-2" />
                      Abrir página de pagamento
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
