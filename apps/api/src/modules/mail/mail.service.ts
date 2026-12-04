import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { BrevoClient } from "@getbrevo/brevo";

export type EmailDeliveryStatus = {
  configured: boolean;
  provider: string | null;
  message: string;
  /** Reason the most recent delivery attempt failed, if any. */
  lastError: string | null;
};

export type MailDeliveryResult = {
  sent: boolean;
  error?: string;
};

export type AccountRole = "ADMIN" | "TEACHER" | "STUDENT";

type CredentialsEmail = {
  to: string;
  name: string;
  role: AccountRole;
  password: string;
};

type ActionLinkEmail = {
  to: string;
  name: string;
  url: string;
};

type ContactMessageEmail = {
  name: string;
  email: string;
  institution: string | null;
  subject: string;
  message: string;
};

const ROLE_LABEL: Record<AccountRole, string> = {
  ADMIN: "school admin",
  TEACHER: "teacher",
  STUDENT: "student",
};

const BRAND = "#2548f5";
const INK = "#0d1220";
const MUTED = "#5b6478";
const BORDER = "#e3e7f0";

const SMTP_KEY_MESSAGE =
  "BREVO_API_KEY currently holds a Brevo SMTP key (xsmtps…). The Brevo API needs a v3 API key that starts with xkeysib-. Create one at app.brevo.com/settings/keys/api and replace the value.";

const SMTP_SENDER_MESSAGE =
  "BREVO_SENDER_EMAIL is empty, so the Brevo SMTP login address is used as sender. Brevo only accepts senders verified under Senders & IP → Senders; set BREVO_SENDER_EMAIL to that address.";

/**
 * Transactional email delivery through the Brevo v3 API.
 *
 * The service never throws: account management must keep working when Brevo is
 * misconfigured or unreachable, and the caller reports `credentialsEmailPending`
 * so the admin knows the password was not delivered.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly client: BrevoClient | null;
  private readonly sender: { email: string; name: string } | null;
  private readonly configIssue: string | null;
  private readonly webUrl: string;
  private lastError: string | null = null;

  constructor(private readonly config: ConfigService) {
    const apiKey = this.config.get<string>("BREVO_API_KEY")?.trim() ?? "";
    const senderEmail =
      this.config.get<string>("BREVO_SENDER_EMAIL")?.trim() ||
      this.config.get<string>("LOGIN")?.trim() ||
      "";
    const senderName =
      this.config.get<string>("BREVO_SENDER_NAME")?.trim() || "LerniaLMS";

    this.webUrl = (
      this.config.get<string>("WEB_URL") ?? "http://localhost:3000"
    ).replace(/\/$/, "");

    if (!apiKey) {
      this.client = null;
      this.sender = null;
      this.configIssue =
        "Email delivery is not configured. Add BREVO_API_KEY (Brevo API v3 key) and BREVO_SENDER_EMAIL to the API environment.";
      return;
    }

    if (apiKey.startsWith("xsmtp")) {
      this.client = null;
      this.sender = null;
      this.configIssue = SMTP_KEY_MESSAGE;
      return;
    }

    if (!isEmail(senderEmail)) {
      this.client = null;
      this.sender = null;
      this.configIssue =
        "Set BREVO_SENDER_EMAIL to a sender address verified in Brevo (it falls back to the SMTP LOGIN address).";
      return;
    }

    if (senderEmail.toLowerCase().endsWith("@smtp-brevo.com")) {
      this.client = null;
      this.sender = null;
      this.configIssue = SMTP_SENDER_MESSAGE;
      return;
    }

    this.client = new BrevoClient({ apiKey });
    this.sender = { email: senderEmail, name: senderName };
    this.configIssue = null;
  }

  status(): EmailDeliveryStatus {
    if (this.configIssue || !this.client) {
      return {
        configured: false,
        provider: this.sender?.email ? "Brevo" : null,
        message:
          this.configIssue ??
          "Email delivery is not configured. Add BREVO_API_KEY to the API environment.",
        lastError: this.lastError,
      };
    }

    return {
      configured: true,
      provider: "Brevo",
      message: `Brevo is configured. Account emails (credentials, email confirmation, password resets) are sent from ${this.sender?.email ?? "the configured sender"}.`,
      lastError: this.lastError,
    };
  }

  async sendAccountCredentials(
    input: CredentialsEmail,
  ): Promise<MailDeliveryResult> {
    const roleLabel = ROLE_LABEL[input.role];

    return this.send({
      to: input.to,
      subject: `Your LerniaLMS ${roleLabel} account is ready`,
      htmlContent: credentialsTemplate({
        name: input.name,
        roleLabel,
        email: input.to,
        password: input.password,
        loginUrl: `${this.webUrl}/login`,
      }),
      textContent: [
        `Hi ${input.name},`,
        "",
        `A LerniaLMS ${roleLabel} account has been created for you.`,
        `Email: ${input.to}`,
        `Temporary password: ${input.password}`,
        "",
        `Sign in at ${this.webUrl}/login and change your password after the first login.`,
        "",
        "If you were not expecting this email, contact your institution admin.",
      ].join("\n"),
    });
  }

  /** Confirmation link sent right after a school account is registered. */
  async sendEmailVerification(input: ActionLinkEmail): Promise<MailDeliveryResult> {
    return this.send({
      to: input.to,
      subject: "Confirm your LerniaLMS email address",
      htmlContent: linkTemplate({
        name: input.name,
        heading: "Confirm your email address",
        intro:
          "Thanks for registering with LerniaLMS. Confirm this email address to secure your school account.",
        buttonLabel: "Confirm email address",
        url: input.url,
        expires: "This link expires in 24 hours.",
      }),
      textContent: [
        `Hi ${input.name},`,
        "",
        "Thanks for registering with LerniaLMS. Confirm your email address to secure your school account:",
        input.url,
        "",
        "This link expires in 24 hours. If you did not create this account, ignore this email.",
      ].join("\n"),
    });
  }

  /** Password reset link, used by the forgot-password form and admin resets. */
  async sendPasswordResetLink(
    input: ActionLinkEmail,
  ): Promise<MailDeliveryResult> {
    return this.send({
      to: input.to,
      subject: "Reset your LerniaLMS password",
      htmlContent: linkTemplate({
        name: input.name,
        heading: "Reset your password",
        intro:
          "We received a request to reset the password for your LerniaLMS account. Choose a new password from the link below.",
        buttonLabel: "Choose a new password",
        url: input.url,
        expires: "This link expires in 60 minutes and can be used once.",
      }),
      textContent: [
        `Hi ${input.name},`,
        "",
        "We received a request to reset your LerniaLMS password. Choose a new password here:",
        input.url,
        "",
        "This link expires in 60 minutes and can be used once. If you did not request it, you can ignore this email.",
      ].join("\n"),
    });
  }

  /** Delivers a public contact-form submission to the configured inbox. */
  async sendContactMessage(
    input: ContactMessageEmail,
  ): Promise<MailDeliveryResult> {
    const configuredInbox =
      this.config.get<string>("CONTACT_INBOX_EMAIL")?.trim() ?? "";
    const inbox = isEmail(configuredInbox)
      ? configuredInbox
      : "hello@lernialms.com";

    return this.send({
      to: inbox,
      replyTo: { email: input.email, name: input.name },
      subject: `[Contact] ${cleanHeader(input.subject)} from ${cleanHeader(input.name)}`,
      htmlContent: contactTemplate(input),
      textContent: [
        "New contact form submission",
        "",
        `Name: ${input.name}`,
        `Email: ${input.email}`,
        `Institution: ${input.institution ?? "—"}`,
        `Subject: ${input.subject}`,
        "",
        input.message,
        "",
        "Sent from the LerniaLMS website contact form. Reply directly to this email to respond.",
      ].join("\n"),
    });
  }

  private async send(message: {
    to: string;
    subject: string;
    htmlContent: string;
    textContent: string;
    replyTo?: { email: string; name?: string };
  }): Promise<MailDeliveryResult> {
    if (!this.client || !this.sender) {
      return {
        sent: false,
        error: this.configIssue ?? "Email delivery is not configured.",
      };
    }

    try {
      await this.client.transactionalEmails.sendTransacEmail({
        sender: this.sender,
        to: [{ email: message.to }],
        subject: cleanHeader(message.subject),
        htmlContent: message.htmlContent,
        textContent: message.textContent,
        ...(message.replyTo ? { replyTo: message.replyTo } : {}),
      });
      this.lastError = null;
      return { sent: true };
    } catch (error) {
      const detail = describeError(error);
      this.lastError = detail;
      this.logger.warn(`Brevo could not email ${message.to}: ${detail}`);
      return { sent: false, error: detail };
    }
  }
}

function credentialsTemplate(input: {
  name: string;
  roleLabel: string;
  email: string;
  password: string;
  loginUrl: string;
}): string {
  const heading = "Your account is ready";
  const intro = `A LerniaLMS ${input.roleLabel} account has been created for you.`;

  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f5f7fb;font-family:Arial,Helvetica,sans-serif;color:${INK};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;">
      <tr>
        <td style="padding:0 0 16px;">
          <span style="display:inline-block;padding:6px 10px;border-radius:999px;background:${BRAND};color:#ffffff;font-size:12px;font-weight:bold;letter-spacing:0.4px;">
            LerniaLMS
          </span>
        </td>
      </tr>
      <tr>
        <td style="background:#ffffff;border:1px solid ${BORDER};border-radius:16px;padding:24px;">
          <h1 style="margin:0 0 8px;font-size:20px;line-height:1.3;">${heading}</h1>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:${MUTED};">
            Hi ${escapeHtml(input.name)}, ${escapeHtml(intro)}
          </p>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${BORDER};border-radius:12px;">
            <tr>
              <td style="padding:14px 16px;font-size:14px;">
                <p style="margin:0 0 6px;color:${MUTED};font-size:12px;text-transform:uppercase;letter-spacing:0.5px;">Email</p>
                <p style="margin:0 0 14px;font-weight:bold;">${escapeHtml(input.email)}</p>
                <p style="margin:0 0 6px;color:${MUTED};font-size:12px;text-transform:uppercase;letter-spacing:0.5px;">Temporary password</p>
                <p style="margin:0;font-family:'Courier New',monospace;font-size:16px;font-weight:bold;letter-spacing:1px;">${escapeHtml(input.password)}</p>
              </td>
            </tr>
          </table>
          <p style="margin:18px 0;">
            <a href="${escapeHtml(input.loginUrl)}" style="display:inline-block;padding:12px 18px;border-radius:10px;background:${BRAND};color:#ffffff;font-size:14px;font-weight:bold;text-decoration:none;">
              Sign in to LerniaLMS
            </a>
          </p>
          <p style="margin:0;font-size:12px;line-height:1.6;color:${MUTED};">
            Change this password after your first sign-in. Passwords are never shown to your institution admin.
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 4px 0;font-size:11px;line-height:1.6;color:${MUTED};">
          This message was sent automatically by LerniaLMS. If you were not expecting it, contact your institution admin.
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function linkTemplate(input: {
  name: string;
  heading: string;
  intro: string;
  buttonLabel: string;
  url: string;
  expires: string;
}): string {
  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f5f7fb;font-family:Arial,Helvetica,sans-serif;color:${INK};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;">
      <tr>
        <td style="padding:0 0 16px;">
          <span style="display:inline-block;padding:6px 10px;border-radius:999px;background:${BRAND};color:#ffffff;font-size:12px;font-weight:bold;letter-spacing:0.4px;">
            LerniaLMS
          </span>
        </td>
      </tr>
      <tr>
        <td style="background:#ffffff;border:1px solid ${BORDER};border-radius:16px;padding:24px;">
          <h1 style="margin:0 0 8px;font-size:20px;line-height:1.3;">${escapeHtml(input.heading)}</h1>
          <p style="margin:0 0 16px;font-size:14px;line-height:1.6;color:${MUTED};">
            Hi ${escapeHtml(input.name)}, ${escapeHtml(input.intro)}
          </p>
          <p style="margin:18px 0;">
            <a href="${escapeHtml(input.url)}" style="display:inline-block;padding:12px 18px;border-radius:10px;background:${BRAND};color:#ffffff;font-size:14px;font-weight:bold;text-decoration:none;">
              ${escapeHtml(input.buttonLabel)}
            </a>
          </p>
          <p style="margin:0 0 10px;font-size:12px;line-height:1.6;color:${MUTED};">
            ${escapeHtml(input.expires)}
          </p>
          <p style="margin:0;font-size:12px;line-height:1.6;color:${MUTED};">
            If the button does not work, copy this link into your browser:<br />
            <span style="word-break:break-all;">${escapeHtml(input.url)}</span>
          </p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 4px 0;font-size:11px;line-height:1.6;color:${MUTED};">
          This message was sent automatically by LerniaLMS. If you were not expecting it, you can ignore it.
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function contactTemplate(input: ContactMessageEmail): string {
  const safeMessage = escapeHtml(input.message).replace(/\r?\n/g, "<br />");
  const institution = input.institution
    ? `<tr>
              <td style="padding:10px 16px;color:${MUTED};font-size:12px;text-transform:uppercase;letter-spacing:0.5px;">Institution</td>
              <td style="padding:10px 16px;font-size:14px;">${escapeHtml(input.institution)}</td>
            </tr>`
    : "";

  return `<!doctype html>
<html>
  <body style="margin:0;padding:24px;background:#f5f7fb;font-family:Arial,Helvetica,sans-serif;color:${INK};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;">
      <tr>
        <td style="padding:0 0 16px;">
          <span style="display:inline-block;padding:6px 10px;border-radius:999px;background:${BRAND};color:#ffffff;font-size:12px;font-weight:bold;letter-spacing:0.4px;">
            LerniaLMS contact form
          </span>
        </td>
      </tr>
      <tr>
        <td style="background:#ffffff;border:1px solid ${BORDER};border-radius:16px;padding:24px;">
          <h1 style="margin:0 0 16px;font-size:20px;line-height:1.3;">${escapeHtml(input.subject)}</h1>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid ${BORDER};border-radius:12px;border-collapse:separate;">
            <tr>
              <td style="padding:10px 16px;color:${MUTED};font-size:12px;text-transform:uppercase;letter-spacing:0.5px;">Name</td>
              <td style="padding:10px 16px;font-size:14px;font-weight:bold;">${escapeHtml(input.name)}</td>
            </tr>
            <tr>
              <td style="padding:10px 16px;color:${MUTED};font-size:12px;text-transform:uppercase;letter-spacing:0.5px;">Email</td>
              <td style="padding:10px 16px;font-size:14px;"><a href="mailto:${escapeHtml(input.email)}" style="color:${BRAND};">${escapeHtml(input.email)}</a></td>
            </tr>
            ${institution}
            <tr>
              <td style="padding:10px 16px;color:${MUTED};font-size:12px;text-transform:uppercase;letter-spacing:0.5px;">Subject</td>
              <td style="padding:10px 16px;font-size:14px;">${escapeHtml(input.subject)}</td>
            </tr>
          </table>
          <h2 style="margin:20px 0 8px;font-size:14px;color:${MUTED};text-transform:uppercase;letter-spacing:0.5px;">Message</h2>
          <p style="margin:0;font-size:14px;line-height:1.7;">${safeMessage}</p>
        </td>
      </tr>
      <tr>
        <td style="padding:16px 4px 0;font-size:11px;line-height:1.6;color:${MUTED};">
          Sent from the LerniaLMS website contact form. Reply directly to this email to respond to ${escapeHtml(input.name)}.
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function cleanHeader(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function isEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function describeError(error: unknown): string {
  if (error && typeof error === "object") {
    const candidate = error as {
      message?: string;
      statusCode?: number;
      body?: unknown;
    };
    const status = candidate.statusCode ? ` (${candidate.statusCode})` : "";
    if (candidate.message) return `${candidate.message}${status}`;
  }
  return error instanceof Error ? error.message : String(error);
}
