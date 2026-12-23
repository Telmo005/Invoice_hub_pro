import type { Metadata } from 'next';
import MainLayout from '@/app/components/layout/MainLayout';
import Footer from '@/app/components/layout/sections/Footer';
import { PLANS } from '@/lib/payments/config';

// Página criada para corrigir o 404 nos links do Footer -- conteúdo
// descreve fielmente o modelo de negócio atual (planos, pagamentos via
// PaySuite, responsabilidade sobre o conteúdo dos documentos). Não
// substitui aconselhamento jurídico -- recomenda-se revisão por um
// advogado antes de tratar isto como documento legal definitivo.

export const metadata: Metadata = {
  title: 'Termos de Uso',
  description: 'Termos de uso do Invoice Hub Pro: planos, pagamentos, responsabilidade pelo conteúdo dos documentos e disponibilidade do serviço.',
  alternates: { canonical: '/termos-de-uso' },
};

export default function TermosDeUsoPage() {
  return (
    <MainLayout>
      <section className="max-w-3xl mx-auto px-4 sm:px-6 pt-32 pb-20 text-gray-700">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Termos de Uso</h1>
        <p className="text-sm text-gray-400 mb-10">Última atualização: dezembro de 2026</p>

        <div className="space-y-8 text-sm leading-relaxed">
          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">1. Quem opera este serviço</h2>
            <p>
              O Invoice Hub Pro é operado por <strong>Telmo Augusto Sigauque Junior</strong>, pessoa
              individual (freelancer) sediada em Moçambique -- não é uma empresa registada. Mais
              detalhes na página <a href="/about" className="text-indigo-600 hover:underline">Sobre</a>.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">2. O serviço</h2>
            <p>
              A Invoice Hub Pro é uma aplicação para criar e gerir faturas, cotações e
              recibos. Está disponível em três modelos: pagamento por documento ({PLANS.pay_per_documento.valor} MT por
              documento), subscrição mensal ({PLANS.mensal.valor} MT/mês, documentos ilimitados) ou
              licença anual ({PLANS.anual.moeda} {PLANS.anual.valor}/ano, 12 meses de acesso ilimitado
              entregue digitalmente através da ativação da conta associada ao e-mail registado). Os preços
              atuais estão sempre visíveis na página de Preços.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">3. A tua conta</h2>
            <p>
              O acesso é feito através de login com a tua conta Google. És responsável por
              manter o acesso a essa conta seguro -- qualquer pessoa com acesso à tua conta
              Google consegue aceder aos teus documentos na aplicação.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">4. Responsabilidade pelo conteúdo</h2>
            <p>
              És responsável pela exatidão dos dados que introduzes nos teus documentos
              (dados fiscais, valores, impostos). A aplicação ajuda a gerar e organizar os
              documentos, mas não substitui aconselhamento contabilístico ou fiscal
              profissional.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">5. Pagamentos e subscrição</h2>
            <p>
              Os pagamentos em MZN podem ser processados via PaySuite/Debito Pay (M-Pesa, e-Mola,
              mKesh, Visa/Mastercard ou PayFast). A licença anual em {PLANS.anual.moeda} ({PLANS.anual.moeda} {PLANS.anual.valor}/ano)
              é entregue digitalmente: após a confirmação do pagamento, a conta associada ao e-mail
              registado é ativada por 12 meses e o cliente recebe confirmação por e-mail com os dados
              da licença. Não há produtos físicos nem envio postal. Tanto na subscrição mensal como na
              licença anual, a renovação não é automática -- enviamos um lembrete antes da data de
              expiração e a criação direta de documentos fica bloqueada se o plano não for renovado.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">6. Disponibilidade do serviço</h2>
            <p>
              Fazemos o possível para manter a aplicação disponível, mas não garantimos
              disponibilidade ininterrupta. Recomendamos guardar cópias dos teus documentos
              importantes fora da aplicação (download/impressão).
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">7. Suporte e contacto</h2>
            <p>
              Para dúvidas, problemas técnicos ou pedidos relacionados com a tua conta, usa a
              opção de contacto/suporte disponível na aplicação, ou escreve diretamente para{' '}
              <a href="mailto:telmo.sigauquejunior@gmail.com" className="text-indigo-600 hover:underline">
                telmo.sigauquejunior@gmail.com
              </a>
              .
            </p>
          </div>

          <div>
            <h2 className="text-lg font-semibold text-gray-900 mb-2">8. Alterações a estes termos</h2>
            <p>
              Estes termos podem ser atualizados à medida que o serviço evolui. Vamos indicar
              sempre a data da última atualização no topo desta página.
            </p>
          </div>
        </div>
      </section>
      <Footer />
    </MainLayout>
  );
}
