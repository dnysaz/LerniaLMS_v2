import { Injectable, Logger, Optional } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { BrevoClient } from "@getbrevo/brevo";

import { PlatformConfigService } from "../settings/platform-config.service.js";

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
  /**
   * Sign-in link for the button. For teacher/student accounts this is a
   * stable main-domain redirect (`/go/{schoolId}/{role}`) that resolves to
   * the school's current portal subdomain when clicked.
   */
  loginUrl?: string;
  /** Human-readable current portal address shown in the email body copy. */
  portalUrl?: string;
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
const SOFT = "#f7f9fc";
const PAPER_BG = "#edf0f7";

/** Same wordmark the web navbar uses. */
const LOGO_URL = "https://cdn.lernialms.com/lernia-logo/1.png";
const SITE_URL = "https://lernialms.com";
const SUPPORT_EMAIL = "hello@lernialms.com";
const FONT_STACK =
  "'Segoe UI', Roboto, 'Helvetica Neue', Arial, Helvetica, sans-serif";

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

  constructor(
    private readonly config: ConfigService,
    @Optional() private readonly platform?: PlatformConfigService,
  ) {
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
    const loginUrl = input.loginUrl ?? `${this.webUrl}/login`;
    const portalUrl = input.portalUrl ?? loginUrl;

    return this.send({
      to: input.to,
      subject: `Your LerniaLMS ${roleLabel} account is ready`,
      htmlContent: credentialsTemplate({
        name: input.name,
        roleLabel,
        email: input.to,
        password: input.password,
        loginUrl,
        portalUrl,
      }),
      textContent: [
        `Hi ${input.name},`,
        "",
        `A LerniaLMS ${roleLabel} account has been created for you.`,
        `Email: ${input.to}`,
        `Temporary password: ${input.password}`,
        "",
        `Sign in at ${loginUrl} and change your password after the first login.`,
        ...(portalUrl !== loginUrl ? [`Your school portal: ${portalUrl}`] : []),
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
        recipientEmail: input.to,
        heading: "Confirm your email address",
        intro:
          "Thanks for registering with LerniaLMS. Confirm this email address to secure your school account and unlock your institution dashboard.",
        buttonLabel: "Confirm email address",
        url: input.url,
        expires: "This link expires in 24 hours.",
        footerNote:
          "This email was sent to {email} because a LerniaLMS school account was registered with this address. If this was not you, you can safely ignore this message — no account will be activated.",
        preheader:
          "Confirm your email address to secure your LerniaLMS school account.",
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
        recipientEmail: input.to,
        heading: "Reset your password",
        intro:
          "We received a request to reset the password for your LerniaLMS account. Choose a new password from the secure link below — it is the only step needed to regain access.",
        buttonLabel: "Choose a new password",
        url: input.url,
        expires: "This link expires in 60 minutes and can be used once.",
        footerNote:
          "This email was sent to {email} because a password reset was requested for a LerniaLMS account using this address. If this was not you, ignore this message — your password will remain unchanged.",
        preheader:
          "Reset your LerniaLMS password — this link expires in 60 minutes.",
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
      (await this.platform?.get("adminAlertEmail", ""))?.trim() ?? "";
    const envInbox =
      this.config.get<string>("CONTACT_INBOX_EMAIL")?.trim() ?? "";
    const inbox = isEmail(configuredInbox)
      ? configuredInbox
      : isEmail(envInbox)
        ? envInbox
        : "lernialms@gmail.com";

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

    const configuredName = (await this.platform?.get("emailSenderName", ""))?.trim();

    try {
      await this.client.transactionalEmails.sendTransacEmail({
        sender: configuredName
          ? { ...this.sender, name: configuredName }
          : this.sender,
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

function emailLayout(input: {
  preheader: string;
  content: string;
  footerNote: string;
}): string {
  const year = new Date().getFullYear();
  const footerLinks: Array<[string, string]> = [
    ["Website", `${SITE_URL}`],
    ["Pricing", `${SITE_URL}/price`],
    ["Documentation", `${SITE_URL}/documentation`],
    ["Help center", `${SITE_URL}/help`],
    ["Privacy policy", `${SITE_URL}/privacy`],
    ["Terms of service", `${SITE_URL}/terms`],
  ];
  const links = footerLinks
    .map(
      ([label, href]) =>
        `<a href="${href}" style="color:${BRAND};font-weight:600;text-decoration:none;">${label}</a>`,
    )
    .join(`<span style="color:${BORDER};">&nbsp;&nbsp;·&nbsp;&nbsp;</span>`);

  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="x-apple-disable-message-reformatting" />
    <title>LerniaLMS</title>
    <style>
      body { margin: 0; padding: 0; -webkit-text-size-adjust: 100%; -ms-text-size-adjust: 100%; }
      img { border: 0; height: auto; line-height: 100%; outline: none; text-decoration: none; }
      table { border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
      @media only screen and (max-width: 680px) {
        .email-container { width: 100% !important; }
        .content-pad { padding-left: 24px !important; padding-right: 24px !important; }
        .footer-pad { padding-left: 24px !important; padding-right: 24px !important; }
        .header-pad { padding-left: 24px !important; padding-right: 24px !important; }
      }
    </style>
  </head>
  <body style="margin:0;padding:0;background-color:${PAPER_BG};font-family:${FONT_STACK};color:${INK};">
    <div style="display:none;font-size:1px;line-height:1px;max-height:0;max-width:0;opacity:0;overflow:hidden;mso-hide:all;">${escapeHtml(input.preheader)}${"&zwnj;&nbsp;".repeat(18)}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${PAPER_BG}" style="background-color:${PAPER_BG};">
      <tr>
        <td align="center" style="padding:36px 16px 40px;">
          <table role="presentation" class="email-container" width="640" cellpadding="0" cellspacing="0" style="width:640px;max-width:100%;">
            <tr>
              <td bgcolor="#ffffff" style="background-color:#ffffff;border:1px solid ${BORDER};border-radius:20px;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  <tr>
                    <td class="header-pad" style="padding:30px 44px 0;">
                      <img src="${LOGO_URL}" alt="LerniaLMS" width="184" style="display:block;height:42px;width:auto;max-width:100%;" />
                    </td>
                  </tr>
                  <tr>
                    <td class="header-pad" style="padding:20px 44px 0;">
                      <div style="height:1px;background-color:${BORDER};font-size:0;line-height:0;">&nbsp;</div>
                    </td>
                  </tr>
                  <tr>
                    <td class="content-pad" style="padding:28px 44px 32px;">
                      ${input.content}
                    </td>
                  </tr>
                  <tr>
                    <td bgcolor="${SOFT}" class="footer-pad" style="background-color:${SOFT};border-top:1px solid ${BORDER};border-radius:0 0 20px 20px;padding:26px 44px 30px;text-align:center;">
                      <p style="margin:0 0 4px;font-size:15px;font-weight:bold;color:${INK};">LerniaLMS</p>
                      <p style="margin:0 0 14px;font-size:12px;color:${MUTED};">Neat online learning for every institution</p>
                      <p style="margin:0 0 16px;font-size:12px;line-height:1.8;">${links}</p>
                      <p style="margin:0 0 8px;font-size:11.5px;line-height:1.7;color:${MUTED};">${escapeHtml(input.footerNote)}</p>
                      <p style="margin:0;font-size:11.5px;line-height:1.7;color:${MUTED};">
                        © ${year} LerniaLMS · Questions? Contact us at
                        <a href="mailto:${SUPPORT_EMAIL}" style="color:${BRAND};font-weight:600;text-decoration:none;">${SUPPORT_EMAIL}</a>
                      </p>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function greeting(name: string): string {
  return `<p style="margin:0 0 14px;font-size:16px;line-height:1.6;">Hi ${escapeHtml(name)},</p>`;
}

function intro(text: string): string {
  return `<p style="margin:0 0 20px;font-size:15px;line-height:1.75;color:${MUTED};">${escapeHtml(text)}</p>`;
}

function signOff(): string {
  return `<p style="margin:28px 0 0;font-size:15px;line-height:1.7;">Warm regards,<br /><strong style="color:${INK};">LerniaLMS Team</strong></p>`;
}

function actionButton(url: string, label: string): string {
  const safeUrl = escapeHtml(url);
  const safeLabel = escapeHtml(label);

  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;">
  <tr>
    <td align="left">
      <!--[if mso]>
      <v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${safeUrl}" style="width:288px;height:54px;v-text-anchor:middle;" arcsize="22%" fillcolor="${BRAND}" strokecolor="${BRAND}">
        <w:anchorlock/>
        <center style="font-family:Arial,sans-serif;font-size:16px;font-weight:bold;color:#ffffff;">${safeLabel}</center>
      </v:roundrect>
      <![endif]-->
      <!--[if !mso]><!-- -->
      <a href="${safeUrl}" target="_blank" style="display:inline-block;padding:16px 36px;border-radius:12px;background-color:${BRAND};color:#ffffff;font-size:16px;font-weight:bold;line-height:1;text-decoration:none;">${safeLabel}</a>
      <!--<![endif]-->
    </td>
  </tr>
</table>`;
}

function infoBox(rows: Array<[string, string]>): string {
  const body = rows
    .map(
      ([label, value], index) => `<tr>
        <td style="padding:${index === 0 ? "16px" : "0"} 20px ${index === rows.length - 1 ? "16px" : "6px"};font-size:11px;font-weight:bold;letter-spacing:0.8px;text-transform:uppercase;color:${MUTED};">${escapeHtml(label)}</td>
      </tr>
      <tr>
        <td style="padding:0 20px ${index === rows.length - 1 ? "0" : "16px"};font-size:15px;line-height:1.6;">${value}</td>
      </tr>`,
    )
    .join("");

  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${SOFT}" style="background-color:${SOFT};border:1px solid ${BORDER};border-radius:14px;margin:0 0 24px;">
  ${body}
</table>`;
}

function noteBox(text: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">
  <tr>
    <td style="border-left:4px solid ${BRAND};background-color:${SOFT};border-radius:0 10px 10px 0;padding:14px 18px;font-size:13.5px;line-height:1.7;color:${MUTED};">${text}</td>
  </tr>
</table>`;
}

function credentialsTemplate(input: {
  name: string;
  roleLabel: string;
  email: string;
  password: string;
  loginUrl: string;
  portalUrl: string;
}): string {
  const content = `
    <h1 style="margin:0 0 16px;font-size:26px;line-height:1.3;font-weight:bold;">Your account is ready</h1>
    ${greeting(input.name)}
    ${intro(`A LerniaLMS ${input.roleLabel} account has been created for you. Use the credentials below to sign in — and please change your temporary password right after your first sign-in.`)}
    ${infoBox([
      ["Email", `<strong>${escapeHtml(input.email)}</strong>`],
      [
        "Temporary password",
        `<span style="font-family:'Courier New',Courier,monospace;font-size:18px;font-weight:bold;letter-spacing:1.5px;color:${INK};">${escapeHtml(input.password)}</span>`,
      ],
    ])}
    ${actionButton(input.loginUrl, "Sign in to LerniaLMS")}
    ${noteBox(
      `<strong style="color:${INK};">Security tip:</strong> passwords are never shown to your institution admin. Keep this email private and sign in only at <a href="${escapeHtml(input.loginUrl)}" style="color:${BRAND};font-weight:600;text-decoration:none;">${escapeHtml(input.portalUrl)}</a>.`,
    )}
    ${signOff()}`;

  return emailLayout({
    preheader:
      "Your LerniaLMS account is ready — email and temporary password inside.",
    content,
    footerNote: `This email was sent to ${input.email} because a LerniaLMS account was created for this address. If you were not expecting it, please contact your institution admin.`,
  });
}

function linkTemplate(input: {
  name: string;
  recipientEmail: string;
  heading: string;
  intro: string;
  buttonLabel: string;
  url: string;
  expires: string;
  footerNote: string;
  preheader: string;
}): string {
  const content = `
    <h1 style="margin:0 0 16px;font-size:26px;line-height:1.3;font-weight:bold;">${escapeHtml(input.heading)}</h1>
    ${greeting(input.name)}
    ${intro(input.intro)}
    ${actionButton(input.url, input.buttonLabel)}
    ${noteBox(`<strong style="color:${INK};">Please note:</strong> ${escapeHtml(input.expires)} If you did not request this, you can safely ignore this email.`)}
    <p style="margin:0;font-size:12px;line-height:1.7;color:${MUTED};">
      If the button does not work, copy this link into your browser:<br />
      <a href="${escapeHtml(input.url)}" target="_blank" style="color:${BRAND};font-weight:600;text-decoration:none;word-break:break-all;">${escapeHtml(input.url)}</a>
    </p>
    ${signOff()}`;

  return emailLayout({
    preheader: input.preheader,
    content,
    footerNote: input.footerNote.replace("{email}", input.recipientEmail),
  });
}

function contactTemplate(input: ContactMessageEmail): string {
  const safeMessage = escapeHtml(input.message).replace(/\r?\n/g, "<br />");
  const rows: Array<[string, string]> = [
    ["Name", `<strong>${escapeHtml(input.name)}</strong>`],
    [
      "Email",
      `<a href="mailto:${escapeHtml(input.email)}" style="color:${BRAND};font-weight:600;text-decoration:none;">${escapeHtml(input.email)}</a>`,
    ],
  ];

  if (input.institution) {
    rows.push(["Institution", escapeHtml(input.institution)]);
  }

  rows.push(["Subject", escapeHtml(input.subject)]);

  const content = `
    <h1 style="margin:0 0 16px;font-size:26px;line-height:1.3;font-weight:bold;">${escapeHtml(input.subject)}</h1>
    ${intro("You have received a new message from the LerniaLMS website contact form. The details are below — simply reply to this email to respond to the sender.")}
    ${infoBox(rows)}
    <p style="margin:0 0 10px;font-size:11px;font-weight:bold;letter-spacing:0.8px;text-transform:uppercase;color:${MUTED};">Message</p>
    <p style="margin:0;font-size:15px;line-height:1.8;">${safeMessage}</p>
    ${signOff()}`;

  return emailLayout({
    preheader: `New message from ${input.name} via the LerniaLMS contact form.`,
    content,
    footerNote:
      "This notification was sent automatically by the LerniaLMS website contact form. Reply directly to the original sender's email to respond.",
  });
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
