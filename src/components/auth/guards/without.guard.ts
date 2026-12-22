import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { AuthService } from '../auth.service';
import { extractToken, getRequest } from '../auth.utils';

/** Login optional: guests get authMember = null, logged-in members get personalised data (meLiked, views) */
@Injectable()
export class WithoutGuard implements CanActivate {
	constructor(private readonly authService: AuthService) {}

	async canActivate(context: ExecutionContext): Promise<boolean> {
		const request = getRequest(context);
		const token = extractToken(request);
		request.authMember = null;

		if (token) {
			try {
				request.authMember = await this.authService.verifyToken(token);
			} catch {
				request.authMember = null; // an expired token just means "guest"
			}
		}
		return true;
	}
}
