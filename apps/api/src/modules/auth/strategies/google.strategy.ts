import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import type { Profile } from "passport-google-oauth20";
import { Strategy, type VerifyCallback } from "passport-google-oauth20";

import type { GoogleProfilePayload } from "../auth.types.js";

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, "google") {
  constructor(config: ConfigService) {
    super({
      clientID: config.get<string>("GOOGLE_CLIENT_ID") ?? "not-configured",
      clientSecret:
        config.get<string>("GOOGLE_CLIENT_SECRET") ?? "not-configured",
      callbackURL: config.getOrThrow<string>("GOOGLE_CALLBACK_URL"),
      scope: ["email", "profile"],
    });
  }

  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): void {
    const email = profile.emails?.[0]?.value;

    if (!email) {
      done(new UnauthorizedException("Google account has no email address"));
      return;
    }

    const payload: GoogleProfilePayload = {
      googleId: profile.id,
      email: email.toLowerCase(),
      name: profile.displayName || email.split("@")[0] || "Users",
      avatarUrl: profile.photos?.[0]?.value,
    };

    done(null, payload);
  }
}
