import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { ScheduleModule } from '@nestjs/schedule';
import { GraphQLFormattedError } from 'graphql';
import { AppController } from './app.controller';
import { AppResolver } from './app.resolver';
import { ComponentsModule } from './components/components.module';
import { DatabaseModule } from './database/database.module';
import { T } from './libs/types/common';

/** Turns any thrown error into { code, message } so clients always get the same shape */
export const formatGraphQLError = (formatted: GraphQLFormattedError, error: unknown): GraphQLFormattedError => {
	const original: T = (error as T)?.originalError ?? {};
	const response: T = (formatted.extensions as T)?.originalError ?? original?.response ?? {};
	const rawMessage = response?.message ?? formatted.message;
	const message = Array.isArray(rawMessage) ? rawMessage.join(', ') : rawMessage; // class-validator gives an array

	return {
		message,
		path: formatted.path,
		extensions: {
			code: formatted.extensions?.code ?? 'INTERNAL_SERVER_ERROR',
			status: response?.statusCode,
		},
	};
};

@Module({
	imports: [
		ConfigModule.forRoot({ isGlobal: true }),
		GraphQLModule.forRoot<ApolloDriverConfig>({
			driver: ApolloDriver,
			autoSchemaFile: true,
			sortSchema: true,
			playground: true,
			introspection: true,
			context: ({ req }: T) => ({ req }),
			formatError: formatGraphQLError,
		}),
		ScheduleModule.forRoot(),
		DatabaseModule,
		ComponentsModule,
	],
	controllers: [AppController],
	providers: [AppResolver],
})
export class AppModule {}
