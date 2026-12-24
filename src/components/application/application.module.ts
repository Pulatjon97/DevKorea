import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import ApplicationSchema from '../../schemas/Application.model';
import { AuthModule } from '../auth/auth.module';
import { JobModule } from '../job/job.module';
import { MemberModule } from '../member/member.module';
import { NotificationModule } from '../notification/notification.module';
import { ApplicationService } from './application.service';
import { ApplicationResolver } from './application.resolver';

@Module({
	imports: [
		MongooseModule.forFeature([{ name: 'Application', schema: ApplicationSchema }]),
		AuthModule,
		JobModule,
		MemberModule,
		NotificationModule,
	],
	providers: [ApplicationService, ApplicationResolver],
})
export class ApplicationModule {}
