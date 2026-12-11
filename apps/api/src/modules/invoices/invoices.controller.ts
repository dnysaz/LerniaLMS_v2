import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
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
import { CreateInvoiceDto } from "./dto/create-invoice.dto.js";
import { QueryInvoicesDto } from "./dto/query-invoices.dto.js";
import { InvoicesService } from "./invoices.service.js";

@ApiTags("invoices")
@ApiBearerAuth()
@Controller("invoices")
export class InvoicesController {
  constructor(private readonly invoices: InvoicesService) {}

  @Get()
  @Roles("ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "List invoices" })
  list(@CurrentUser() actor: AuthenticatedUser, @Query() query: QueryInvoicesDto) {
    return this.invoices.list(actor, query.schoolId);
  }

  @Get(":id")
  @Roles("ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Invoice detail" })
  @ApiOkResponse({ description: "Invoice detail" })
  findOne(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.invoices.findOne(actor, id);
  }

  @Post()
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Create an invoice" })
  @ApiCreatedResponse({ description: "Invoice created" })
  create(@CurrentUser() actor: AuthenticatedUser, @Body() dto: CreateInvoiceDto) {
    return this.invoices.create(actor, dto);
  }

  @Delete(":id")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Delete an invoice" })
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.invoices.remove(actor, id);
  }
}
