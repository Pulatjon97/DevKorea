import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import MemberSchema from '../../schemas/Member.model';
import { AuthModule } from '../auth/auth.module';
import { ViewModule } from '../view/view.module';
import { LikeModule } from '../like/like.module';
import { NotificationModule } from '../notification/notification.module';
import { MemberService } from './member.service';
import { MemberResolver } from './member.resolver';

@Module({
	imports: [
		MongooseModule.forFeature([{ name: 'Member', schema: MemberSchema }]),
		AuthModule,
		ViewModule,
		LikeModule,
		NotificationModule,
	],
	providers: [MemberService, MemberResolver],
	exports: [MemberService], // job, article, comment, follow and application modules update member counters
})
export class MemberModule {}
