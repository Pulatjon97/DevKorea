import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { getRequest } from '../auth.utils';

/**
 * Gives a resolver the logged-in member, set by AuthGuard / RolesGuard / WithoutGuard.
 *   @AuthMember() member         -> whole member (or null)
 *   @AuthMember('_id') memberId  -> one field (or null)
 */
export const AuthMember = createParamDecorator((field: string | undefined, context: ExecutionContext) => {
	const member = getRequest(context)?.authMember;
	if (!member) return null;
	return field ? member[field] : member;
});
