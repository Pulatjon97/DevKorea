import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Message } from '../../../libs/enums/common.enum';
import { MemberType } from '../../../libs/enums/member.enum';
import { ROLES_KEY } from '../decorators/roles.decorator';
import { AuthService } from '../auth.service';
import { extractToken, getRequest } from '../auth.utils';

/** Login required AND the member's type must be one of @Roles(...) */
@Injectable()
export class RolesGuard implements CanActivate {
	constructor(
		private readonly reflector: Reflector,
		private readonly authService: AuthService,
	) {}

	async canActivate(context: ExecutionContext): Promise<boolean> {
		const roles = this.reflector.getAllAndOverride<MemberType[]>(ROLES_KEY, [context.getHandler(), context.getClass()]);
		if (!roles?.length) return true;

		const request = getRequest(context);
		const token = extractToken(request);
		if (!token) throw new UnauthorizedException(Message.TOKEN_NOT_EXIST);

		const authMember = await this.authService.verifyToken(token);
		if (!roles.includes(authMember.memberType)) throw new ForbiddenException(Message.ONLY_SPECIFIC_ROLES_ALLOWED);

		request.authMember = authMember;
		return true;
	}
}
