/**
 * Undoes a hire that was made by mistake (HIRED is a final step on the website).
 *   npm run unhire -- <developer nickname>
 * The application goes back to SUBMITTED and the "You were hired" notification is deleted.
 */
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AppModule } from '../src/app.module';
import { Application } from '../src/libs/dto/application/application';
import { Member } from '../src/libs/dto/member/member';
import { Notification } from '../src/libs/dto/notification/notification';
import { ApplicationStatus } from '../src/libs/enums/application.enum';
import { NotificationType } from '../src/libs/enums/notification.enum';

(async () => {
	const nick = process.argv[2];
	if (!nick) {
		console.error('Which developer? Example: npm run unhire -- leo_fullstack');
		process.exit(1);
	}

	process.env.BATCH_ENABLED = 'false';
	const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
	// strict: false finds the models inside their feature modules
	const model = <M>(name: string) => app.get<Model<M>>(getModelToken(name), { strict: false });

	const member = await model<Member>('Member').findOne({ memberNick: nick }).exec();
	const hired = member
		? await model<Application>('Application')
				.find({ memberId: member._id, applicationStatus: ApplicationStatus.HIRED })
				.exec()
		: [];

	if (!member) console.log(`No account named "${nick}".`);
	else if (!hired.length) console.log(`${nick} is not hired anywhere, nothing to do.`);
	for (const a of hired) {
		await model<Application>('Application').updateOne(
			{ _id: a._id, applicationStatus: ApplicationStatus.HIRED },
			{ applicationStatus: ApplicationStatus.SUBMITTED },
		);
		const removed = await model<Notification>('Notification').deleteMany({
			receiverId: member._id,
			applicationId: a._id,
			notificationType: NotificationType.APPLICATION_STATUS,
			notificationTitle: /^Congratulations! You were hired/,
		});
		console.log(`Done: ${nick} is not hired any more. Notifications deleted: ${removed.deletedCount}.`);
	}
	await app.close();
	process.exit(member ? 0 : 1);
})().catch((err) => {
	console.error(err);
	process.exit(1);
});
