import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';

export type OtpDeliveryMode = 'resend' | 'console';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  async sendOtpEmail(
    toEmail: string,
    code: string,
    expiresInMinutes: number,
  ): Promise<OtpDeliveryMode> {
    const apiKey = process.env.RESEND_API_KEY?.trim();
    const from =
      process.env.EMAIL_FROM?.trim() || 'Waga Quote <onboarding@resend.dev>';

    if (!apiKey) {
      if (process.env.NODE_ENV === 'production') {
        throw new ServiceUnavailableException(
          'Email delivery is not configured. Set RESEND_API_KEY on the server.',
        );
      }

      // Safe local development fallback — never returned in the API response.
      this.logger.log(
        `\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n[DEV EMAIL OTP]\nTo: ${toEmail}\nCode: ${code}\nExpires in: ${expiresInMinutes} min\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━`,
      );
      return 'console';
    }

    const html = `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #d6e1ee;border-radius:16px;background:#ffffff;color:#0b1f38;">
        <h2 style="margin:0 0 8px;color:#0b203a;">Verify your Waga Quote email</h2>
        <p style="margin:0 0 20px;font-size:14px;color:#475569;line-height:1.5;">
          Enter the 6-digit verification code below to activate your account. This code expires in <strong>${expiresInMinutes} minutes</strong>.
        </p>
        <div style="background:#f5f8fc;border:1px solid #d6e1ee;border-radius:12px;padding:18px;text-align:center;font-size:32px;font-weight:700;letter-spacing:10px;color:#0b203a;font-family:monospace;">
          ${code}
        </div>
        <p style="margin:20px 0 0;font-size:12px;color:#64748b;">
          If you did not request this code, you can safely ignore this email.
        </p>
      </div>
    `;

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [toEmail],
        subject: `${code} is your Waga Quote verification code`,
        html,
        text: `Your Waga Quote verification code is ${code}. It expires in ${expiresInMinutes} minutes.`,
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      this.logger.error(`Resend API error (${response.status}): ${errorText}`);
      throw new ServiceUnavailableException(
        'Could not send verification email right now. Please try resending in a moment.',
      );
    }

    return 'resend';
  }
}
