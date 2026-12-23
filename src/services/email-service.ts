// src/services/email-service.ts
import nodemailer from 'nodemailer';
import { PLANS, type PlanoId } from '@/lib/payments/config';

export interface LicenseActivationEmailData {
  email: string;
  customerName?: string;
  plano: PlanoId;
  valor: number;
  moeda: string;
  licenseKey: string;
  paymentReference?: string;
  dataInicio: string;
  dataExpiracao: string;
  loginUrl?: string;
  subscriptionUrl?: string;
}

export interface EmailDocumentData {
  documentId: string;
  documentNumber: string;
  documentType: 'fatura' | 'cotacao';
  clientName: string;
  clientEmail: string;
  date: string;
  totalValue?: string;
  currency?: string;
}

export class EmailService {
  private transporter: nodemailer.Transporter;

  constructor() {
    if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
      throw new Error('Credenciais de email não configuradas');
    }

    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    });
  }

  private escapeHtml(text: unknown): string {
    if (text === null || text === undefined) return '';
    return String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  private getDocumentDisplayInfo(documentType: 'fatura' | 'cotacao') {
    const isCotacao = documentType === 'cotacao';
    return {
      typeDisplay: isCotacao ? 'Cotação' : 'Fatura',
      typeDisplayLower: isCotacao ? 'cotação' : 'fatura',
    };
  }

  private generateViewLink(documentId: string): string {
    const baseUrl = process.env.NEXT_PUBLIC_APP_URL;
    
    if (!baseUrl) {
      throw new Error('NEXT_PUBLIC_APP_URL não configurado');
    }

    return `${baseUrl.replace(/\/$/, '')}/api/document/view/${documentId}`;
  }

  async sendDocumentLink(documentData: EmailDocumentData): Promise<{ success: boolean; message: string }> {
    try {
      console.log('📧 EmailService: Iniciando envio para:', documentData.clientEmail);

      if (!documentData.documentId?.trim()) {
        throw new Error('ID do documento é obrigatório');
      }

      if (!documentData.documentNumber?.trim()) {
        throw new Error('Número do documento é obrigatório');
      }

      if (!documentData.clientEmail?.trim()) {
        throw new Error('Email do cliente é obrigatório');
      }

      const { typeDisplay, typeDisplayLower } = this.getDocumentDisplayInfo(documentData.documentType);
      
      const viewLink = this.generateViewLink(documentData.documentId);
      console.log('📧 EmailService: Link de visualização gerado:', viewLink);

      const htmlTemplate = this.createEmailTemplate(documentData, typeDisplay, typeDisplayLower, viewLink);

      const mailOptions = {
        from: `"Invoice Hub Pro" <${process.env.GMAIL_USER}>`,
        to: documentData.clientEmail,
        subject: `${typeDisplay} ${documentData.documentNumber} - Invoice Hub Pro`,
        html: htmlTemplate,
      };

      await this.transporter.sendMail(mailOptions);
      
      console.log('✅ Email enviado com sucesso para:', documentData.clientEmail);
      
      return {
        success: true,
        message: `${typeDisplay} enviada com sucesso para ${documentData.clientEmail}`
      };

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro ao enviar email';
      console.error('❌ Erro no envio de email:', errorMessage);
      
      return {
        success: false,
        message: errorMessage
      };
    }
  }

  private createSimpleEmailTemplate(title: string, message: string, buttonLabel: string, buttonLink: string): string {
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${this.escapeHtml(title)} - Invoice Hub Pro</title>
</head>
<body style="margin:0;padding:0;background:#f8fafc;font-family:'Inter','Segoe UI',system-ui,sans-serif;color:#1f2937;">
    <div style="max-width:600px;margin:0 auto;background:#ffffff;">
        <div style="background:linear-gradient(135deg,#1e40af 0%,#3b82f6 100%);color:white;padding:32px 30px;text-align:center;">
            <div style="font-size:22px;font-weight:700;">Invoice Hub Pro</div>
            <h1 style="font-size:22px;font-weight:600;margin:12px 0 0 0;">${this.escapeHtml(title)}</h1>
        </div>
        <div style="padding:32px 30px;">
            <p style="font-size:15px;color:#4b5563;line-height:1.6;margin:0 0 28px 0;">${message}</p>
            <div style="text-align:center;">
                <a href="${buttonLink}" style="display:inline-block;background:#2563eb;color:white;padding:14px 28px;text-decoration:none;border-radius:8px;font-weight:600;font-size:15px;" target="_blank" rel="noopener noreferrer">
                    ${this.escapeHtml(buttonLabel)}
                </a>
            </div>
        </div>
        <div style="text-align:center;padding:24px 30px;background:#f8fafc;border-top:1px solid #e5e7eb;color:#6b7280;font-size:13px;">
            <p style="margin:4px 0;"><strong>Invoice Hub Pro</strong> — Telmo Augusto Sigauque Junior</p>
            <p style="margin:4px 0;">Suporte: telmo.sigauquejunior@gmail.com | WhatsApp: +258 84 201 0505</p>
            <p style="margin:4px 0;">Esta é uma mensagem automática. Por favor, não responda a este email.</p>
        </div>
    </div>
</body>
</html>`;
  }

  async sendLicenseActivated(data: LicenseActivationEmailData): Promise<{ success: boolean; message: string }> {
    try {
      const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'https://invoice-hub-pro.vercel.app').replace(/\/$/, '');
      const loginUrl = data.loginUrl || `${baseUrl}/login`;
      const subscriptionUrl = data.subscriptionUrl || `${baseUrl}/pages/subscription`;
      const isAnual = data.plano === 'anual';
      const planLabel = isAnual ? 'Licença Anual (12 meses)' : 'Assinatura Mensal';
      const formatDate = (value: string) =>
        new Date(value).toLocaleDateString('pt-MZ', { day: '2-digit', month: 'long', year: 'numeric' });
      const customerLabel = data.customerName ? this.escapeHtml(data.customerName) : this.escapeHtml(data.email);

      const message = `
        Olá <strong>${customerLabel}</strong>,<br><br>
        A sua <strong>${this.escapeHtml(planLabel)}</strong> no Invoice Hub Pro foi <strong>ativada com sucesso</strong> e já tem acesso completo à criação de faturas, cotações e recibos.<br><br>
        <table style="width:100%;border-collapse:collapse;background:#f8fafc;border:1px solid #e5e7eb;border-radius:8px;margin:16px 0;font-size:14px;">
          <tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Conta ativada</td><td style="padding:10px 14px;font-weight:600;border-bottom:1px solid #e5e7eb;">${this.escapeHtml(data.email)}</td></tr>
          <tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Plano</td><td style="padding:10px 14px;font-weight:600;border-bottom:1px solid #e5e7eb;">${this.escapeHtml(planLabel)}</td></tr>
          <tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Valor</td><td style="padding:10px 14px;font-weight:600;border-bottom:1px solid #e5e7eb;">${this.escapeHtml(data.moeda)} ${this.escapeHtml(Number(data.valor).toFixed(2))}</td></tr>
          <tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Chave de licença</td><td style="padding:10px 14px;font-family:monospace;font-weight:600;border-bottom:1px solid #e5e7eb;">${this.escapeHtml(data.licenseKey)}</td></tr>
          ${data.paymentReference ? `<tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Referência do pagamento</td><td style="padding:10px 14px;font-family:monospace;font-weight:600;border-bottom:1px solid #e5e7eb;">${this.escapeHtml(data.paymentReference)}</td></tr>` : ''}
          <tr><td style="padding:10px 14px;color:#6b7280;border-bottom:1px solid #e5e7eb;">Data de início</td><td style="padding:10px 14px;font-weight:600;border-bottom:1px solid #e5e7eb;">${this.escapeHtml(formatDate(data.dataInicio))}</td></tr>
          <tr><td style="padding:10px 14px;color:#6b7280;">Válida até</td><td style="padding:10px 14px;font-weight:600;">${this.escapeHtml(formatDate(data.dataExpiracao))}</td></tr>
        </table>
        Inicie sessão com o seu e-mail registado para começar a utilizar a plataforma ou consulte o estado da sua licença em <a href="${subscriptionUrl}" style="color:#2563eb;">${this.escapeHtml(subscriptionUrl)}</a>.
      `;

      const html = this.createSimpleEmailTemplate(
        `Sua ${planLabel} está ativa`,
        message,
        'Aceder ao Invoice Hub Pro',
        loginUrl
      );

      await this.transporter.sendMail({
        from: `"Invoice Hub Pro" <${process.env.GMAIL_USER}>`,
        to: data.email,
        subject: `${planLabel} ativada — Invoice Hub Pro (${data.licenseKey})`,
        html
      });

      return { success: true, message: `Email de ativação enviado para ${data.email}` };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro ao enviar email de ativação';
      console.error('❌ Erro ao enviar email de ativação:', errorMessage);
      return { success: false, message: errorMessage };
    }
  }

  async sendSubscriptionReminder(email: string, dueDate: string, renewLink: string, plano: PlanoId = 'mensal'): Promise<{ success: boolean; message: string }> {
    try {
      const formattedDate = new Date(dueDate).toLocaleDateString('pt-MZ', { day: '2-digit', month: 'long', year: 'numeric' });
      const label = plano === 'anual' ? 'licença anual' : 'assinatura mensal';
      const html = this.createSimpleEmailTemplate(
        `A sua ${label} vai expirar em breve`,
        `A sua ${label} da Invoice Hub Pro vence em <strong>${this.escapeHtml(formattedDate)}</strong>. Para continuar a criar documentos sem interrupção, renove agora.`,
        'Renovar plano',
        renewLink
      );
      await this.transporter.sendMail({
        from: `"Invoice Hub Pro" <${process.env.GMAIL_USER}>`,
        to: email,
        subject: `A sua ${label} Invoice Hub Pro vence em breve`,
        html
      });
      return { success: true, message: 'Lembrete enviado' };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro ao enviar lembrete';
      console.error('❌ Erro ao enviar lembrete de assinatura:', errorMessage);
      return { success: false, message: errorMessage };
    }
  }

  async sendSubscriptionBlocked(email: string, renewLink: string, plano: PlanoId = 'mensal'): Promise<{ success: boolean; message: string }> {
    try {
      const label = plano === 'anual' ? 'licença anual' : 'assinatura mensal';
      const html = this.createSimpleEmailTemplate(
        `A sua ${label} expirou`,
        `A sua ${label} da Invoice Hub Pro expirou e a criação direta de novos documentos foi bloqueada. Renove o plano para recuperar o acesso, ou continue a usar a app pagando ${PLANS.pay_per_documento.valor} MT por documento.`,
        'Renovar plano',
        renewLink
      );
      await this.transporter.sendMail({
        from: `"Invoice Hub Pro" <${process.env.GMAIL_USER}>`,
        to: email,
        subject: `A sua ${label} Invoice Hub Pro expirou`,
        html
      });
      return { success: true, message: 'Aviso de bloqueio enviado' };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro ao enviar aviso';
      console.error('❌ Erro ao enviar aviso de bloqueio de assinatura:', errorMessage);
      return { success: false, message: errorMessage };
    }
  }

  async sendErrorDigest(email: string, subject: string, html: string): Promise<{ success: boolean; message: string }> {
    try {
      await this.transporter.sendMail({
        from: `"Invoice Hub Pro" <${process.env.GMAIL_USER}>`,
        to: email,
        subject,
        html
      });
      return { success: true, message: 'Digest de erros enviado' };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro ao enviar digest';
      console.error('❌ Erro ao enviar digest de erros:', errorMessage);
      return { success: false, message: errorMessage };
    }
  }

  async sendContactMessage(nome: string, emailRemetente: string, mensagem: string): Promise<{ success: boolean; message: string }> {
    const destinatario = process.env.ALERT_EMAIL;
    if (!destinatario) {
      return { success: false, message: 'ALERT_EMAIL não configurado' };
    }
    try {
      await this.transporter.sendMail({
        from: `"Invoice Hub Pro" <${process.env.GMAIL_USER}>`,
        to: destinatario,
        replyTo: emailRemetente,
        subject: `[Suporte] Nova mensagem de ${this.escapeHtml(nome)}`,
        html: `
          <p><strong>Nome:</strong> ${this.escapeHtml(nome)}</p>
          <p><strong>Email:</strong> ${this.escapeHtml(emailRemetente)}</p>
          <p><strong>Mensagem:</strong></p>
          <p>${this.escapeHtml(mensagem).replace(/\n/g, '<br>')}</p>
        `
      });
      return { success: true, message: 'Mensagem de contacto enviada' };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Erro ao enviar mensagem';
      console.error('❌ Erro ao enviar mensagem de contacto:', errorMessage);
      return { success: false, message: errorMessage };
    }
  }

  private createEmailTemplate(
    documentData: EmailDocumentData, 
    typeDisplay: string, 
    typeDisplayLower: string,
    viewLink: string
  ): string {
    return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${typeDisplay} ${this.escapeHtml(documentData.documentNumber)} - Invoice Hub Pro</title>
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: 'Inter', 'Segoe UI', system-ui, sans-serif;
            line-height: 1.6;
            color: #1f2937;
            background: #f8fafc;
            -webkit-font-smoothing: antialiased;
        }
        
        .email-wrapper {
            max-width: 600px;
            margin: 0 auto;
            background: #ffffff;
        }
        
        .header {
            background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%);
            color: white;
            padding: 40px 30px;
            text-align: center;
        }
        
        .logo {
            font-size: 24px;
            font-weight: 700;
            margin-bottom: 8px;
            letter-spacing: -0.5px;
        }
        
        .header h1 {
            font-size: 28px;
            font-weight: 600;
            margin: 16px 0 8px 0;
        }
        
        .header p {
            opacity: 0.9;
            font-size: 16px;
        }
        
        .content {
            padding: 40px 30px;
        }
        
        .greeting {
            font-size: 16px;
            margin-bottom: 24px;
            color: #4b5563;
        }
        
        .message {
            font-size: 15px;
            color: #4b5563;
            margin-bottom: 32px;
            line-height: 1.6;
        }
        
        .download-section {
            text-align: center;
            margin: 32px 0;
        }
        
        .primary-button {
            display: inline-block;
            background: #2563eb;
            color: white;
            padding: 16px 32px;
            text-decoration: none;
            border-radius: 8px;
            font-weight: 600;
            font-size: 16px;
            transition: all 0.2s ease;
            border: none;
            cursor: pointer;
            margin-top: 16px;
        }
        
        .primary-button:hover {
            background: #1d4ed8;
            transform: translateY(-1px);
        }
        
        .support-section {
            border-top: 1px solid #e5e7eb;
            padding-top: 24px;
            margin-top: 32px;
        }
        
        .support-title {
            font-size: 16px;
            font-weight: 600;
            margin-bottom: 8px;
        }
        
        .footer {
            text-align: center;
            padding: 32px 30px;
            background: #f8fafc;
            border-top: 1px solid #e5e7eb;
            color: #6b7280;
            font-size: 14px;
        }
        
        .footer p {
            margin: 4px 0;
        }
        
        @media (max-width: 600px) {
            .header {
                padding: 30px 20px;
            }
            
            .content {
                padding: 30px 20px;
            }
        }
    </style>
</head>
<body>
    <div class="email-wrapper">
        <div class="header">
            <div class="logo">INVOICE HUB PRO</div>
            <h1>${typeDisplay} Disponível</h1>
            <p>Sua ${typeDisplayLower} foi processada e está pronta para visualização</p>
        </div>
        
        <div class="content">
            <p class="greeting">Prezado(a) <strong>${this.escapeHtml(documentData.clientName)}</strong>,</p>

            <p class="message">
                Informamos que sua ${typeDisplayLower} <strong>${this.escapeHtml(documentData.documentNumber)}</strong> foi processada com sucesso e está disponível para download.
                <br><br>
                Clique no botão abaixo para visualizar e baixar sua ${typeDisplayLower} em formato PDF.
            </p>

            <div class="download-section">
                <a href="${viewLink}" class="primary-button" target="_blank" rel="noopener noreferrer">
                    📄 Baixar ${typeDisplay}
                </a>
            </div>

            <div class="support-section">
                <p class="support-title">📞 Precisa de ajuda?</p>
                <p>Entre em contacto connosco respondendo a este email ou através do nosso suporte.</p>
            </div>
        </div>
        
        <div class="footer">
            <p><strong>Invoice Hub Pro</strong> — Telmo Augusto Sigauque Junior</p>
            <p>Email: telmo.sigauquejunior@gmail.com</p>
            <p style="margin-top: 16px; font-size: 12px; opacity: 0.8;">
                Esta é uma mensagem automática. Por favor, não responda a este email.
            </p>
        </div>
    </div>
</body>
</html>`;
  }
}

export const emailService = new EmailService();