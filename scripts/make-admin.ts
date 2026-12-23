/**
 * Chooses the site's one admin.
 *   npm run make-admin -- <nickname>             first time
 *   npm run make-admin -- <nickname> --replace   hand the role to another account
 * Admins cannot sign up or be appointed through the API on purpose, so it is done here.
 */
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AppModule } from '../src/app.module';
import { Member } from '../src/libs/dto/member/member';
import { MemberStatus, MemberType } from '../src/libs/enums/member.enum';

(async () => {
	const nick = process.argv[2];
	const replace = process.argv.includes('--replace');
	if (!nick) {
		console.error('Which account? Example: npm run make-admin -- john_admin');
		process.exit(1);
	}

	process.env.BATCH_ENABLED = 'false';
	const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
	const memberModel = app.get<Model<Member>>(getModelToken('Member'));
	const finish = async (message: string, code: number) => {
		console.log(message);
		await app.close();
		process.exit(code);
	};

	const target = await memberModel.findOne({ memberNick: nick, memberStatus: MemberStatus.ACTIVE }).exec();
	if (!target) {
		return finish(`No active account named "${nick}". Sign up on the website first, then run this again.`, 1);
	}

	// the site has one admin
	const others = await memberModel.find({ memberType: MemberType.ADMIN, _id: { $ne: target._id } }).exec();
	if (others.length && !replace) {
		const names = others.map((m) => m.memberNick).join(', ');
		return finish(
			`The site already has an admin: ${names}. To replace it, run: npm run make-admin -- ${nick} --replace`,
			1,
		);
	}
	for (const m of others) {
		await memberModel.updateOne(
			{ _id: m._id },
			{ memberType: m.companyName ? MemberType.COMPANY : MemberType.DEVELOPER },
		);
	}
	await memberModel.updateOne({ _id: target._id }, { memberType: MemberType.ADMIN });
	await finish(`Done: ${nick} is now the admin. Refresh the website to see the Admin page.`, 0);
})().catch((err) => {
	console.error(err);
	process.exit(1);
});
