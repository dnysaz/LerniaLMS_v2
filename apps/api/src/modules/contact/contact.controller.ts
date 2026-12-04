import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";

import { Public } from "../../common/decorators/public.decorator.js";
import { ContactService } from "./contact.service.js";
import { ContactDto } from "./dto/contact.dto.js";

@ApiTags("contact")
@Controller("contact")
export class ContactController {
  constructor(private readonly contact: ContactService) {}

  @Public()
  @Post()
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 300_000 } })
  @ApiOperation({ summary: "Send a message from the public contact form" })
  async submit(@Body() dto: ContactDto): Promise<{ sent: boolean }> {
    const result = await this.contact.submit(dto);

    if (!result.sent) {
      throw new ServiceUnavailableException(
        "We could not send your message right now. Please email hello@lernialms.com directly.",
      );
    }

    return result;
  }
}
