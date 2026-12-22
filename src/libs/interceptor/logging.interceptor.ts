import { CallHandler, ExecutionContext, Injectable, Logger, NestInterceptor } from '@nestjs/common';
import { GqlContextType, GqlExecutionContext } from '@nestjs/graphql';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

/** Logs every GraphQL operation name and how long it took */
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
	private readonly logger = new Logger('GraphQL');

	public intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
		if (context.getType<GqlContextType>() !== 'graphql') return next.handle();

		const startedAt = Date.now();
		const info = GqlExecutionContext.create(context).getInfo();
		const operation = `${info.parentType.name}.${info.fieldName}`;

		return next.handle().pipe(tap(() => this.logger.log(`${operation} - ${Date.now() - startedAt}ms`)));
	}
}
