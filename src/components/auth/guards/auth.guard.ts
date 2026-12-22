import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Message } from '../../../libs/enums/common.enum';
import { AuthService } from '../auth.service';
import { extractToken, getRequest } from '../auth.utils';

/** Login required */
@Injectable()
export class AuthGuard implements CanActivate {
	constructor(private readonly authService: AuthService) {}

	async canActivate(context: ExecutionContext): Promise<boolean> {
		const request = getRequest(context);
		const token = extractToken(request);
		if (!token) throw new UnauthorizedException(Message.TOKEN_NOT_EXIST);

		request.authMember = await this.authService.verifyToken(token);
		return true;
	}
}
