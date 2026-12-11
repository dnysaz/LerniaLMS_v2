import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Public } from "../../common/decorators/public.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import { SkipCsrf } from "../../common/decorators/skip-csrf.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { ConfirmPaymentDto } from "./dto/confirm-payment.dto.js";
import { CreateSnapPaymentDto } from "./dto/create-snap-payment.dto.js";
import {
  PaymentsService,
  type MidtransNotification,
} from "./payments.service.js";

@ApiTags("payments")
@ApiBearerAuth()
@Controller("payments")
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get("config")
  @Roles("ADMIN")
  @ApiOperation({ summary: "Midtrans client configuration" })
  @ApiOkResponse({ description: "Midtrans config" })
  config() {
    return this.payments.getConfig();
  }

  @Post("midtrans/notification")
  @Public()
  @SkipCsrf()
  @HttpCode(200)
  @ApiOperation({ summary: "Midtrans payment notification webhook" })
  @ApiOkResponse({ description: "Notification processed" })
  notification(@Body() body: MidtransNotification) {
    return this.payments.handleMidtransNotification(body);
  }

  @Get("history")
  @Roles("ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Payment history for the current school" })
  @ApiOkResponse({ description: "Payment history" })
  history(@CurrentUser() actor: AuthenticatedUser) {
    return this.payments.history(actor);
  }

  @Delete("orders/:orderId")
  @Roles("ADMIN")
  @ApiOperation({ summary: "Delete an unpaid/pending payment" })
  @ApiOkResponse({ description: "Pending payment deleted" })
  removeOrder(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("orderId") orderId: string,
  ) {
    return this.payments.removePendingOrder(actor, orderId);
  }

  @Post("snap")
  @Roles("ADMIN")
  @ApiOperation({ summary: "Create a Midtrans Snap payment token" })
  @ApiCreatedResponse({ description: "Snap payment token" })
  snap(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateSnapPaymentDto,
  ) {
    return this.payments.createSnapToken(actor, dto.planId, dto.months);
  }

  @Post("confirm")
  @Roles("ADMIN")
  @ApiOperation({ summary: "Confirm a completed Midtrans payment" })
  @ApiCreatedResponse({ description: "Payment confirmation" })
  confirm(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: ConfirmPaymentDto,
  ) {
    return this.payments.confirmPayment(actor, dto.planId, dto.orderId, dto.months);
  }
}
