import { Global, INestApplication, Module, ValidationPipe } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import mongoose from 'mongoose';
import { AppModule } from '../../src/app.module';
import { DatabaseModule } from '../../src/database/database.module';

/**
 * A database connection that never connects. Models can be created on it,
 * so the whole app (DI graph + GraphQL schema) boots without MongoDB.
 * Any real query would wait, so use it only for checks that do not read data.
 */
@Global()
@Module({
	providers: [
		{
			provide: getConnectionToken(),
			useFactory: () => {
				const connection = mongoose.createConnection();
				connection.set('bufferCommands', false); // fail fast instead of hanging
				return connection;
			},
		},
	],
	exports: [getConnectionToken()],
})
class OfflineDatabaseModule {}

export const createOfflineApp = async (): Promise<INestApplication> => {
	process.env.SECRET_TOKEN = process.env.SECRET_TOKEN ?? 'test-secret';
	process.env.BATCH_ENABLED = 'false';

	const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
		.overrideModule(DatabaseModule)
		.useModule(OfflineDatabaseModule)
		.compile();

	const app = moduleRef.createNestApplication({ logger: false });
	app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidUnknownValues: false }));
	await app.init();
	return app;
};
