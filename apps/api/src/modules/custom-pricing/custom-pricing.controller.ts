import {
  Body,
  Controller,
  Delete,
  Get,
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
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import type {
  CreateCustomPricingRequestDto,
  RedeemCustomPricingCodeDto,
  RejectCustomPricingRequestDto,
} from "./dto/create-custom-pricing-request.dto.js";
import {
  CreateCustomPricingRequestDto as CreateCustomPricingRequestDtoClass,
  RedeemCustomPricingCodeDto as RedeemCustomPricingCodeDtoClass,
  RejectCustomPricingRequestDto as RejectCustomPricingRequestDtoClass,
} from "./dto/create-custom-pricing-request.dto.js";
import { CustomPricingService } from "./custom-pricing.service.js";

@ApiTags("custom-pricing")
@ApiBearerAuth()
@Controller("custom-pricing")
export class CustomPricingController {
  constructor(private readonly requests: CustomPricingService) {}

  @Post()
  @Roles("ADMIN")
  @ApiOperation({ summary: "Submit a custom pricing request (admin only)" })
  @ApiCreatedResponse({ description: "Request submitted" })
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateCustomPricingRequestDtoClass,
  ) {
    return this.requests.create(actor, dto);
  }

  @Get()
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "List all custom pricing requests (superadmin)" })
  list(@CurrentUser() actor: AuthenticatedUser) {
    return this.requests.list(actor);
  }

  @Get("mine")
  @Roles("ADMIN")
  @ApiOperation({ summary: "List my school's custom pricing requests" })
  mine(@CurrentUser() actor: AuthenticatedUser) {
    return this.requests.getMyRequests(actor);
  }

  @Get(":id")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Inspect a custom pricing request (superadmin)" })
  findOne(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    return this.requests.findOne(actor, id);
  }

  @Get("code/:code")
  @Roles("SUPERADMIN", "ADMIN")
  @ApiOperation({ summary: "View a custom pricing request by code" })
  getByCode(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("code") code: string,
  ) {
    return this.requests.getByCode(actor, code);
  }

  @Post(":id/counter")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Counter-offer a price (superadmin)" })
  @ApiOkResponse({ description: "Counter-offer submitted" })
  counter(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() body: { counterPrice: number },
  ) {
    return this.requests.counter(actor, id, Number(body?.counterPrice));
  }

  @Post(":id/accept")
  @Roles("ADMIN")
  @ApiOperation({ summary: "Accept the counter-offer (school admin)" })
  @ApiOkResponse({ description: "Counter-offer accepted" })
  accept(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    return this.requests.accept(actor, id);
  }

  @Post(":id/counter-offer")
  @Roles("ADMIN")
  @ApiOperation({ summary: "Counter the counter-offer with a new price (school admin)" })
  @ApiOkResponse({ description: "Counter-offer submitted" })
  counterOffer(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() body: { proposedPrice: number },
  ) {
    return this.requests.counterOffer(actor, id, Number(body?.proposedPrice));
  }

  @Post(":id/approve")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Approve the request and finalize pricing" })
  @ApiOkResponse({ description: "Request approved" })
  approve(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() body: { price?: number; taxPercentage?: number; discountPercentage?: number },
  ) {
    return this.requests.approve(
      actor,
      id,
      body?.price,
      body?.taxPercentage,
      body?.discountPercentage,
    );
  }

  @Post(":id/reject")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Reject a custom pricing request" })
  @ApiOkResponse({ description: "Request rejected" })
  reject(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() body: RejectCustomPricingRequestDtoClass,
  ) {
    return this.requests.reject(actor, id, body?.reason?.trim() || undefined);
  }

  @Delete(":id")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Delete a custom pricing request" })
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.requests.remove(actor, id);
  }

  @Post("redeem")
  @Roles("ADMIN")
  @ApiOperation({ summary: "Redeem an approved custom pricing code" })
  @ApiOkResponse({ description: "Code redeemed" })
  redeem(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: RedeemCustomPricingCodeDtoClass,
  ) {
    return this.requests.redeem(actor, dto);
  }
}