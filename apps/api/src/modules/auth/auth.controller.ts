import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import {
  ApiBearerAuth,
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { dashboardPathForRole, type Role } from "@lernialms/shared";
import type { Request, Response } from "express";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Public } from "../../common/decorators/public.decorator.js";
import { CsrfGuard } from "../../common/guards/csrf.guard.js";
import type {
  AuthenticatedUser,
  SessionMeta,
} from "../../common/types/authenticated-user.js";
import {
  clearRefreshCookie,
  REFRESH_COOKIE_NAME,
  setRefreshCookie,
} from "./auth.cookies.js";
import { AuthService } from "./auth.service.js";
import type { GoogleProfilePayload } from "./auth.types.js";
import { AuthResponseDto, UserProfileDto } from "./dto/auth-response.dto.js";
import { ChangePasswordDto } from "./dto/change-password.dto.js";
import { DeleteAccountDto } from "./dto/delete-account.dto.js";
import { ForgotPasswordDto } from "./dto/forgot-password.dto.js";
import { LoginDto } from "./dto/login.dto.js";
import { ResetPasswordDto } from "./dto/reset-password.dto.js";
import { VerifyEmailDto } from "./dto/verify-email.dto.js";
import { RegisterDto } from "./dto/register.dto.js";
import { UpdateProfileDto } from "./dto/update-profile.dto.js";
import { GoogleAuthGuard } from "./strategies/google-auth.guard.js";

@ApiTags("auth")
@Controller("auth")
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: ConfigService,
  ) {}

  @Public()
  @Post("register")
  @UseGuards(CsrfGuard)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @ApiOperation({
    summary: "Register new school with first admin account",
  })
  @ApiOkResponse({ type: AuthResponseDto })
  async register(
    @Body() dto: RegisterDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    const session = await this.auth.register(dto, this.meta(request));
    setRefreshCookie(response, session.refreshToken, session.refreshMaxAgeMs);

    return {
      accessToken: session.accessToken,
      user: session.user,
      verificationEmailPending: session.verificationEmailPending,
    };
  }

  @Public()
  @Post("login")
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @Throttle({ default: { limit: 5, ttl: 300_000 } })
  @ApiOperation({ summary: "Sign in with email and password" })
  @ApiOkResponse({ type: AuthResponseDto })
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    const session = await this.auth.login(dto, this.meta(request));
    setRefreshCookie(response, session.refreshToken, session.refreshMaxAgeMs);

    return { accessToken: session.accessToken, user: session.user };
  }

  @Public()
  @Post("forgot-password")
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @Throttle({ default: { limit: 3, ttl: 300_000 } })
  @ApiOperation({ summary: "Email a password reset link" })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.auth.requestPasswordReset(dto.email);
  }

  @Public()
  @Post("reset-password")
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @Throttle({ default: { limit: 5, ttl: 300_000 } })
  @ApiOperation({ summary: "Set a new password with a reset link token" })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPasswordWithToken(dto.token, dto.newPassword);
  }

  @Public()
  @Post("verify-email")
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @Throttle({ default: { limit: 5, ttl: 300_000 } })
  @ApiOperation({
    summary: "Confirm an email address with a confirmation token",
  })
  verifyEmail(@Body() dto: VerifyEmailDto) {
    return this.auth.verifyEmail(dto.token);
  }

  @Post("verify-email/resend")
  @HttpCode(HttpStatus.OK)
  @UseGuards(CsrfGuard)
  @Throttle({ default: { limit: 3, ttl: 300_000 } })
  @ApiBearerAuth()
  @ApiOperation({ summary: "Resend the email confirmation link" })
  resendVerification(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.resendVerification(user.id);
  }

  @Public()
  @Post("refresh")
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @UseGuards(CsrfGuard)
  @ApiCookieAuth(REFRESH_COOKIE_NAME)
  @ApiOperation({ summary: "Refresh the access token using the refresh cookie" })
  @ApiOkResponse({ type: AuthResponseDto })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<AuthResponseDto> {
    const rawToken = request.cookies?.[REFRESH_COOKIE_NAME] as
      | string
      | undefined;

    if (!rawToken) {
      throw new UnauthorizedException(
        "Session not found. Please sign in again.",
      );
    }

    const session = await this.auth.refresh(rawToken, this.meta(request));
    setRefreshCookie(response, session.refreshToken, session.refreshMaxAgeMs);

    return { accessToken: session.accessToken, user: session.user };
  }

  @Public()
  @Post("logout")
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(CsrfGuard)
  @ApiCookieAuth(REFRESH_COOKIE_NAME)
  @ApiOperation({ summary: "Sign out and revoke the refresh token" })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const rawToken = request.cookies?.[REFRESH_COOKIE_NAME] as
      | string
      | undefined;

    await this.auth.logout(rawToken ?? "");
    clearRefreshCookie(response);
  }

  @Get("me")
  @ApiBearerAuth()
  @ApiOperation({ summary: "Profile of the currently signed-in user" })
  @ApiOkResponse({ type: UserProfileDto })
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.me(user.id);
  }

  @Patch("me")
  @ApiBearerAuth()
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: "Update the signed-in user's profile" })
  @ApiOkResponse({ type: UserProfileDto })
  updateMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateProfileDto,
  ) {
    return this.auth.updateProfile(user.id, dto);
  }

  @Patch("password")
  @ApiBearerAuth()
  @UseGuards(CsrfGuard)
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: "Change the signed-in user's password" })
  changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.auth.changePassword(user.id, dto);
  }

  @Delete("me")
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: "Delete the signed-in user's own account" })
  async deleteMe(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: DeleteAccountDto,
  ) {
    await this.auth.deleteProfile(user.id, dto.password);
    return;
  }

  @Public()
  @Get("google")
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({ summary: "Start login with Google OAuth 2.0" })
  googleAuth(): void {
    // Redirect handled by passport-google-oauth20.
  }

  @Public()
  @Get("google/callback")
  @UseGuards(GoogleAuthGuard)
  @ApiOperation({ summary: "Callback Google OAuth 2.0" })
  async googleCallback(
    @Req() request: Request,
    @Res() response: Response,
  ): Promise<void> {
    try {
      const session = await this.auth.loginWithGoogle(
        request.user as GoogleProfilePayload,
        this.meta(request),
      );

      setRefreshCookie(
        response,
        session.refreshToken,
        session.refreshMaxAgeMs,
      );
      response.redirect(this.redirectFor(session.user.role));
    } catch {
      const webUrl = this.webUrl();
      response.redirect(`${webUrl}/?authError=google`);
    }
  }

  private meta(request: Request): SessionMeta {
    const userAgent = request.headers["user-agent"];

    return {
      ip: request.ip,
      userAgent: typeof userAgent === "string" ? userAgent : undefined,
    };
  }

  private webUrl(): string {
    return (this.config.get<string>("WEB_URL") ?? "http://localhost:3000").replace(
      /\/$/,
      "",
    );
  }

  private redirectFor(role: Role): string {
    const path = dashboardPathForRole(role);

    if (path.startsWith("http")) {
      return path;
    }

    return `${this.webUrl()}${path}`;
  }
}
