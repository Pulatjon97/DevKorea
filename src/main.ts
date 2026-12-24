import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { getConnectionToken } from '@nestjs/mongoose';
import { Connection } from 'mongoose';
import * as express from 'express';
import { graphqlUploadExpress } from 'graphql-upload';
import { AppModule } from './app.module';
import { serveWebsite } from './website';
import { LoggingInterceptor } from './libs/interceptor/logging.interceptor';

async function bootstrap() {
	const app = await NestFactory.create(AppModule);

	if (!process.env.SECRET_TOKEN) throw new Error('SECRET_TOKEN is missing in .env'); // .env is loaded by ConfigModule

	app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidUnknownValues: false }));
	app.useGlobalInterceptors(new LoggingInterceptor());
	app.enableCors({ origin: true, credentials: true });

	app.use(graphqlUploadExpress({ maxFileSize: 5_000_000, maxFiles: 10 }));
	app.use('/uploads', express.static('./uploads'));
	if (process.env.NODE_ENV === 'production') serveWebsite(app);

	const port = Number(process.env.PORT_API ?? 3010);
	await app.listen(port);
	printStartupBanner(port, app.get<Connection>(getConnectionToken()));
}

/** Prints the URLs on their own lines so they are easy to copy (or Cmd+click in VS Code) */
function printStartupBanner(port: number, db: Connection) {
	const base = `http://localhost:${port}`;
	const env = process.env.NODE_ENV === 'production' ? 'production' : 'development';
	const dbState = db.readyState === 1 ? 'connected' : 'NOT connected';
	new Logger('Bootstrap').log(`DevKorea API started (${env})`);
	console.log(
		[
			'',
			'  ┌─────────────────────────────────────────────────────┐',
			'  │  DevKorea API is running                            │',
			'  └─────────────────────────────────────────────────────┘',
			'',
			'  Website:             http://localhost:5174   (started by "npm run dev")',
			`  GraphQL Playground:  ${base}/graphql`,
			`  Health check:        ${base}/health`,
			`  Uploaded images:     ${base}/uploads/...`,
			`  Database:            ${db.name} on ${db.host} (${dbState})`,
			'',
			'  Press Ctrl+C to stop.',
			'',
		].join('\n'),
	);
}

bootstrap();
