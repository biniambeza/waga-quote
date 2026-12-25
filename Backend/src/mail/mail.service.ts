import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import nodemailer from 'nodemailer';

export type MailDeliveryMode = 'resend' | 'console';
export type OtpDeliveryMode = MailDeliveryMode;

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  async sendOtpEmail(
    toEmail: string,
    code: string,
    expiresInMinutes: number,
  ): Promise<MailDeliveryMode> {
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e5e2d9;border-radius:16px;background:#ffffff;color:#111419;">
        <h2 style="margin:0 0 8px;color:#111419;">Verify your WagaQuote email</h2>
        <p style="margin:0 0 20px;font-size:14px;color:#4b5260;line-height:1.5;">
          Enter the 6-digit verification code below to activate your account. This code expires in <strong>${expiresInMinutes} minutes</strong>.
        </p>
        <div style="background:#faf9f6;border:1px solid #f59e0b;border-radius:12px;padding:18px;text-align:center;font-size:32px;font-weight:700;letter-spacing:10px;color:#111419;font-family:monospace;">
          ${code}
        </div>
        <p style="margin:20px 0 0;font-size:12px;color:#6b7280;">
          If you did not request this code, you can safely ignore this email.
        </p>
      </div>
    `;

    return this.dispatch({
      toEmail,
      subject: `${code} is your WagaQuote verification code`,
      html,
      text: `Your WagaQuote verification code is ${code}. It expires in ${expiresInMinutes} minutes.`,
      consoleLabel: `[DEV EMAIL OTP]\nTo: ${toEmail}\nCode: ${code}\nExpires in: ${expiresInMinutes} min`,
    });
  }

  async sendCredentialsEmail(params: {
    toEmail: string;
    shopName: string;
    planName: string;
    tempPassword: string;
    shopUsername?: string;
    shopTempPassword?: string;
    loginUrl: string;
  }): Promise<MailDeliveryMode> {
    const {
      toEmail,
      shopName,
      planName,
      tempPassword,
      shopUsername,
      shopTempPassword,
      loginUrl,
    } = params;
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e5e2d9;border-radius:16px;background:#ffffff;color:#111419;">
        <div style="background:#0b0d10;color:#ffffff;padding:16px 20px;border-radius:12px;margin-bottom:20px;">
          <strong style="color:#f59e0b;font-size:12px;letter-spacing:1.5px;text-transform:uppercase;">WagaQuote Construction AI</strong>
          <h2 style="margin:6px 0 0;font-size:20px;">Welcome, ${shopName}!</h2>
        </div>
        <p style="margin:0 0 16px;font-size:14px;color:#4b5260;line-height:1.5;">
          Your <strong>${planName}</strong> subscription is active. Use the credentials below to sign in and unlock your shop dashboard. You can change both passwords anytime under <strong>Security</strong>.
        </p>
        <div style="background:#faf9f6;border:1px solid #e5e2d9;border-radius:12px;padding:16px;font-family:monospace;font-size:13px;color:#111419;">
          <div style="font-weight:700;margin-bottom:6px;color:#92400e;">1. Owner Account Login (/login)</div>
          <div style="margin-bottom:4px;"><strong>Email:</strong> ${toEmail}</div>
          <div style="margin-bottom:${shopUsername ? '14px' : '0'};"><strong>Temporary Password:</strong> ${tempPassword}</div>
          ${
            shopUsername && shopTempPassword
              ? `<div style="border-top:1px solid #e5e2d9;padding-top:12px;">
                  <div style="font-weight:700;margin-bottom:6px;color:#92400e;">2. Shop Dashboard Unlock Pop-up (/dashboard)</div>
                  <div style="margin-bottom:4px;"><strong>Shop Username:</strong> ${shopUsername}</div>
                  <div><strong>Shop Password:</strong> ${shopTempPassword}</div>
                </div>`
              : ''
          }
        </div>
        <div style="margin-top:20px;">
          <a href="${loginUrl}" style="display:inline-block;background:#f59e0b;color:#0b0d10;text-decoration:none;font-weight:700;padding:12px 22px;border-radius:10px;font-size:14px;">
            Open Shop Dashboard →
          </a>
        </div>
        <p style="margin:18px 0 0;font-size:11px;color:#6b7280;">
          Please change your temporary passwords after signing in.
        </p>
      </div>
    `;

    const shopBlock =
      shopUsername && shopTempPassword
        ? `\n\nShop Dashboard Unlock Pop-up:\nShop Username: ${shopUsername}\nShop Password: ${shopTempPassword}`
        : '';

    return this.dispatch({
      toEmail,
      subject: `Your WagaQuote login credentials for ${shopName}`,
      html,
      text: `Welcome to WagaQuote! Your ${planName} plan for ${shopName} is active.\n\nOwner Login:\nEmail: ${toEmail}\nTemporary Password: ${tempPassword}${shopBlock}\n\nLogin: ${loginUrl}\nPlease change your temporary passwords after signing in.`,
      consoleLabel: `[DEV CREDENTIALS EMAIL]\nTo: ${toEmail}\nShop: ${shopName} (${planName})\nOwner Email: ${toEmail}\nOwner Temp Password: ${tempPassword}${shopBlock}\nLogin URL: ${loginUrl}`,
    });
  }

  async sendQuoteReplyEmail(params: {
    toEmail: string;
    shopName: string;
    shopLocation?: string | null;
    shopContactEmail?: string | null;
    originalQuote: string;
    replyMessage: string;
    subtotalEtb?: number;
  }): Promise<MailDeliveryMode> {
    const {
      toEmail,
      shopName,
      shopLocation,
      shopContactEmail,
      originalQuote,
      replyMessage,
      subtotalEtb,
    } = params;
    const html = `
      <div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto;padding:24px;border:1px solid #e5e2d9;border-radius:16px;background:#ffffff;color:#111419;">
        <div style="background:#0b0d10;color:#ffffff;padding:16px 20px;border-radius:12px;margin-bottom:20px;">
          <strong style="color:#f59e0b;font-size:11px;letter-spacing:1.4px;text-transform:uppercase;">WagaQuote · Supplier Reply</strong>
          <h2 style="margin:6px 0 0;font-size:20px;">Reply from ${shopName}</h2>
          ${shopLocation ? `<p style="margin:4px 0 0;font-size:12px;color:#d6d3d1;">${shopLocation}</p>` : ''}
        </div>
        <div style="background:#faf9f6;border:1px solid #e5e2d9;border-radius:12px;padding:14px;margin-bottom:16px;">
          <p style="margin:0 0 4px;font-size:11px;font-weight:700;text-transform:uppercase;color:#6b7280;">Your Quote Request</p>
          <p style="margin:0;font-size:13px;color:#111419;">${originalQuote}</p>
          ${typeof subtotalEtb === 'number' && subtotalEtb > 0 ? `<p style="margin:8px 0 0;font-size:12px;color:#047857;font-weight:700;">Estimated Subtotal: ${subtotalEtb.toLocaleString('en-US')} ETB</p>` : ''}
        </div>
        <div style="border-left:3px solid #f59e0b;padding:10px 14px;background:#fffbeb;border-radius:0 10px 10px 0;">
          <p style="margin:0 0 4px;font-size:11px;font-weight:700;text-transform:uppercase;color:#92400e;">Supplier Message</p>
          <p style="margin:0;font-size:14px;color:#111419;line-height:1.6;white-space:pre-wrap;">${replyMessage}</p>
        </div>
        ${shopContactEmail ? `<p style="margin:18px 0 0;font-size:12px;color:#4b5260;">Direct contact: <strong>${shopContactEmail}</strong></p>` : ''}
        <p style="margin:12px 0 0;font-size:11px;color:#6b7280;">Sent via WagaQuote Construction AI.</p>
      </div>
    `;

    return this.dispatch({
      toEmail,
      subject: `Reply from ${shopName} regarding your WagaQuote request`,
      html,
      text: `Reply from ${shopName}${shopLocation ? ` (${shopLocation})` : ''}\n\nYour Quote: ${originalQuote}\n\nMessage:\n${replyMessage}${shopContactEmail ? `\n\nDirect contact: ${shopContactEmail}` : ''}`,
      consoleLabel: `[DEV QUOTE REPLY EMAIL]\nTo: ${toEmail}\nFrom Shop: ${shopName}\nQuote: ${originalQuote}\nReply: ${replyMessage}`,
    });
  }

  private async dispatch(input: {
    toEmail: string;
    subject: string;
    html: string;
    text: string;
    consoleLabel: string;
  }): Promise<MailDeliveryMode> {
    const brevoApiKey = process.env.BREVO_API_KEY?.trim();
    const brevoSenderEmail =
      process.env.BREVO_SENDER_EMAIL?.trim() ||
      process.env.GMAIL_USER?.trim() ||
      '';
    const brevoSenderName =
      process.env.BREVO_SENDER_NAME?.trim() || 'Waga Quote';
    const gmailUser = process.env.GMAIL_USER?.trim();
    const gmailAppPassword = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, '');
    const apiKey = process.env.RESEND_API_KEY?.trim();

    // 1. Brevo HTTPS API (port 443 — works on Render Free Tier & sends to ANY email address)
    if (brevoApiKey && brevoSenderEmail) {
      const brevoRes = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoApiKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          sender: { name: brevoSenderName, email: brevoSenderEmail },
          to: [{ email: input.toEmail }],
          subject: input.subject,
          htmlContent: input.html,
          textContent: input.text,
        }),
      });

      if (brevoRes.ok) {
        this.logger.log(
          `Email sent via Brevo HTTPS API (${brevoSenderEmail}) -> ${input.toEmail}`,
        );
        return 'resend';
      }

      const errorText = await brevoRes.text().catch(() => '');
      this.logger.error(`Brevo API error (${brevoRes.status}): ${errorText}`);
      if (!gmailUser && !apiKey) {
        if (process.env.NODE_ENV !== 'production') {
          this.logger.log(
            `\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n${input.consoleLabel}\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
          );
          return 'console';
        }
        throw new ServiceUnavailableException(
          'Could not send email via Brevo right now. Check BREVO_API_KEY and verified BREVO_SENDER_EMAIL.',
        );
      }
      this.logger.warn(`Falling back from Brevo for ${input.toEmail}...`);
    }

    // 2. Gmail SMTP (works locally; Render Free Tier blocks outbound port 465)
    if (gmailUser && gmailAppPassword) {
      try {
        const transporter = nodemailer.createTransport({
          host: 'smtp.gmail.com',
          port: 465,
          secure: true,
          connectionTimeout: 5000,
          greetingTimeout: 5000,
          socketTimeout: 8000,
          auth: { user: gmailUser, pass: gmailAppPassword },
        });
        await transporter.sendMail({
          from: `Waga Quote <${gmailUser}>`,
          to: input.toEmail,
          subject: input.subject,
          html: input.html,
          text: input.text,
        });
        this.logger.log(`Email sent via Gmail SMTP (${gmailUser}) -> ${input.toEmail}`);
        return 'resend';
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        this.logger.error(`Gmail SMTP failed: ${msg}`);
        if (apiKey) {
          this.logger.warn(
            `Falling back to Resend HTTPS API for ${input.toEmail}...`,
          );
        } else if (process.env.NODE_ENV !== 'production') {
          this.logger.log(
            `\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n${input.consoleLabel}\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
          );
          return 'console';
        } else {
          throw new ServiceUnavailableException(
            'Could not send email via Gmail SMTP. Check GMAIL_APP_PASSWORD or set RESEND_API_KEY.',
          );
        }
      }
    }

    const from =
      process.env.EMAIL_FROM?.trim() || 'Waga Quote <onboarding@resend.dev>';

    if (!apiKey) {
      if (process.env.NODE_ENV === 'production') {
        throw new ServiceUnavailableException(
          'Email delivery is not configured. Set RESEND_API_KEY on the server.',
        );
      }

      this.logger.log(
        `\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n${input.consoleLabel}\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
      );
      return 'console';
    }

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [input.toEmail],
        subject: input.subject,
        html: input.html,
        text: input.text,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      this.logger.error(`Resend API error (${response.status}): ${errorText}`);
      // In local dev, log the OTP to the terminal instead of blocking testing with Resend sandbox limits.
      if (process.env.NODE_ENV !== 'production') {
        this.logger.warn(
          `Falling back to console delivery for ${input.toEmail} (Resend sandbox only sends to your own verified Resend email unless a custom domain is verified).`,
        );
        this.logger.log(
          `\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n${input.consoleLabel}\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
        );
        return 'console';
      }
      if (input.subject.includes('verification code')) {
        throw new ServiceUnavailableException(
          'Could not send verification email right now. Please try resending in a moment.',
        );
      }
      return 'console';
    }

    return 'resend';
  }
}
