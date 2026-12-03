import {
  Injectable,
  ServiceUnavailableException,
  type ExecutionContext,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { AuthGuard } from "@nestjs/passport";

@Injectable()
export class GoogleAuthGuard extends AuthGuard("google") {
  constructor(private readonly config: ConfigService) {
    super();
  }

  override canActivate(context: ExecutionContext) {
    if (
      !this.config.get<string>("GOOGLE_CLIENT_ID") ||
      !this.config.get<string>("GOOGLE_CLIENT_SECRET")
    ) {
      throw new ServiceUnavailableException(
        "Google login is not configured on the server",
      );
    }

    return super.canActivate(context);
  }

  /** The API is stateless (JWT + refresh cookie), so OAuth must not use a session. */
  override getAuthenticateOptions() {
    return { session: false };
  }
}
