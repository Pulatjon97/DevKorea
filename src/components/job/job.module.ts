import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import JobSchema from '../../schemas/Job.model';
import ApplicationSchema from '../../schemas/Application.model';
import { AuthModule } from '../auth/auth.module';
import { MemberModule } from '../member/member.module';
import { ViewModule } from '../view/view.module';
import { LikeModule } from '../like/like.module';
import { NotificationModule } from '../notification/notification.module';
import { JobService } from './job.service';
import { JobResolver } from './job.resolver';

@Module({
	imports: [
		MongooseModule.forFeature([
			{ name: 'Job', schema: JobSchema },
			{ name: 'Application', schema: ApplicationSchema }, // read-only here: "did I apply?"
		]),
		AuthModule,
		MemberModule,
		ViewModule,
		LikeModule,
		NotificationModule,
	],
	providers: [JobService, JobResolver],
	exports: [JobService], // used by application, comment and batch
})
export class JobModule {}
