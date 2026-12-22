import { ExecutionContext } from '@nestjs/common';
import { GqlExecutionContext } from '@nestjs/graphql';

/** Returns the HTTP request for both GraphQL and REST calls */
export const getRequest = (context: ExecutionContext): any => {
	if (context.getType<string>() === 'graphql') return GqlExecutionContext.create(context).getContext().req;
	return context.switchToHttp().getRequest();
};

/** "Bearer abc.def.ghi" -> "abc.def.ghi" */
export const extractToken = (request: any): string | null => {
	const header: string | undefined = request?.headers?.authorization;
	if (!header) return null;
	const [scheme, token] = header.split(' ');
	return scheme?.toLowerCase() === 'bearer' && token ? token : null;
};
