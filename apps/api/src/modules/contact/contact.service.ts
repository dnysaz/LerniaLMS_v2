import { Injectable, Logger } from "@nestjs/common";

import { MailService } from "../mail/mail.service.js";
import type { ContactDto } from "./dto/contact.dto.js";

@Injectable()
export class ContactService {
  private readonly logger = new Logger(ContactService.name);

  constructor(private readonly mail: MailService) {}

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
    }

    return { sent: result.sent };
  }
}
