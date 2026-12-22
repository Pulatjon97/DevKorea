import { Logger, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Connection } from 'mongoose';

const logger = new Logger('Database');

@Module({
	imports: [
		MongooseModule.forRootAsync({
			useFactory: () => {
				const isProd = process.env.NODE_ENV === 'production';
				const uri = isProd ? process.env.MONGO_PROD : process.env.MONGO_DEV;
				if (!uri) throw new Error(`${isProd ? 'MONGO_PROD' : 'MONGO_DEV'} is missing in .env`);
				return {
					uri,
					// Called once MongoDB is actually connected
					connectionFactory: (connection: Connection) => {
						console.log(`MongoDB is connected into ${isProd ? 'production' : 'development'} db`);
						connection.on('disconnected', () => logger.warn('MongoDB disconnected, trying to reconnect...'));
						connection.on('reconnected', () => logger.log('MongoDB reconnected'));
						connection.on('error', (err) => logger.error(`MongoDB error: ${err.message}`));
						return connection;
					},
				};
			},
		}),
	],
	exports: [MongooseModule],
})
export class DatabaseModule {}
