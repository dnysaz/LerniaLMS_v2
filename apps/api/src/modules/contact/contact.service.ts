import { Injectable, Logger } from "@nestjs/common";

import { MailService } from "../mail/mail.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import type { ContactDto } from "./dto/contact.dto.js";

@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);

  constructor(
    private readonly mail: MailService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Sends a website contact inquiry to the configured inbox.
   *
   * Returns `{ sent: true }` for honeypot submissions so bots cannot tell that
   * their message was discarded.
   */
  async submit(dto: ContactDto): Promise<{ sent: boolean }> {
    if (dto.website?.trim()) {
      this.logger.warn("Discarded contact form submission caught by honeypot");
      return { sent: true };
    }

    const result = await this.mail.sendContactMessage({
      name: dto.name.trim(),
      email: dto.email.trim(),
      institution: dto.institution?.trim() || null,
      subject: dto.subject,
      message: dto.message.trim(),
    });

    if (!result.sent) {
      this.logger.warn(`Contact email could not be sent: ${result.error ?? "unknown error"}`);
      return { sent: false };
    }

    // In-app notification for superadmins (message content stays in email only).
    try {
      await this.notifications.notifySuperadmins({
        type: "contact_message",
        title: "New contact form message",
        body: `${dto.name.trim()} (${dto.email.trim()}) sent "${dto.subject}". Check the inbox for details.`,
        link: "/sys-admin",
      });
    } catch (error) {
      // Email already delivered; notification failure should not break the form.
      this.logger.warn(`Contact notification could not be created: ${(error as Error).message}`);
    }

    return { sent: true };
  }
}
