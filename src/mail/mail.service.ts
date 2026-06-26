import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;

  constructor(private readonly config: ConfigService) {
    const mjKey = this.config.get<string>('MAILJET_API_KEY');
    const mjSecret = this.config.get<string>('MAILJET_SECRET_KEY');
    if (mjKey && mjSecret) {
      this.logger.log('Mailjet API configured (MAILJET_API_KEY + MAILJET_SECRET_KEY)');
    }

    const host = this.config.get<string>('SMTP_HOST');
    const port = this.config.get<number>('SMTP_PORT');
    const user = this.config.get<string>('SMTP_USER');
    const pass = this.config.get<string>('SMTP_PASS');
    if (host && port && user != null && pass != null) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure: this.config.get<string>('SMTP_SECURE') === 'true',
        auth: { user, pass },
      });
      this.logger.log(`SMTP fallback configured (host=${host}, port=${port})`);
    }

    if (!mjKey && !mjSecret && !this.transporter) {
      this.logger.warn(
        'No email transport: set Mailjet (MAILJET_API_KEY, MAILJET_SECRET_KEY, MAILJET_FROM_EMAIL) or SMTP. Down-alert emails will be skipped.',
      );
    }
  }

  private mailjetConfigured(): boolean {
    const k = this.config.get<string>('MAILJET_API_KEY');
    const s = this.config.get<string>('MAILJET_SECRET_KEY');
    return !!k?.trim() && !!s?.trim();
  }

  isEnabled(): boolean {
    return this.mailjetConfigured() || this.transporter != null;
  }

  private fromAddressSmtp(): string {
    return this.config.get<string>('MAIL_FROM') ?? 'monitoring@localhost';
  }

  private fromMailjet(): { email: string; name: string } {
    const email =
      this.config.get<string>('MAILJET_FROM_EMAIL')?.trim() ||
      this.config.get<string>('MAIL_FROM')?.trim() ||
      'noreply@localhost';
    const name = this.config.get<string>('MAILJET_FROM_NAME')?.trim() || 'Monitoring';
    return { email, name };
  }

  async sendPlainText(to: string[], subject: string, text: string): Promise<void> {
    const unique = [...new Set(to.map((e) => e.trim()).filter(Boolean))];
    if (unique.length === 0) {
      this.logger.warn('sendPlainText: no recipients');
      return;
    }

    if (this.mailjetConfigured()) {
      await this.sendViaMailjet(unique, subject, text);
      return;
    }

    if (this.transporter) {
      await this.transporter.sendMail({
        from: this.fromAddressSmtp(),
        to: unique.join(', '),
        subject,
        text,
      });
      this.logger.log(`Email sent (SMTP): ${subject} → ${unique.length} recipient(s)`);
      return;
    }

    this.logger.warn(`[email skipped — no Mailjet/SMTP] To: ${unique.join(', ')} Subject: ${subject}`);
  }

  private async sendViaMailjet(to: string[], subject: string, text: string): Promise<void> {
    const apiKey = this.config.get<string>('MAILJET_API_KEY')!.trim();
    const apiSecret = this.config.get<string>('MAILJET_SECRET_KEY')!.trim();
    const { email: fromEmail, name: fromName } = this.fromMailjet();

    const auth = Buffer.from(`${apiKey}:${apiSecret}`).toString('base64');
    const res = await fetch('https://api.mailjet.com/v3.1/send', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        Messages: [
          {
            From: { Email: fromEmail, Name: fromName },
            To: to.map((Email) => ({ Email })),
            Subject: subject,
            TextPart: text,
          },
        ],
      }),
    });

    const raw = await res.text();
    if (!res.ok) {
      this.logger.error(`Mailjet send failed: HTTP ${res.status} — ${raw.slice(0, 500)}`);
      throw new Error(`Mailjet send failed: ${res.status}`);
    }

    this.logger.log(`Email sent (Mailjet): ${subject} → ${to.length} recipient(s)`);
  }
}
