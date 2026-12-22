import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import CommentSchema from '../../schemas/Comment.model';
import { AuthModule } from '../auth/auth.module';
import { MemberModule } from '../member/member.module';
import { JobModule } from '../job/job.module';
import { BoardArticleModule } from '../board-article/board-article.module';
import { NotificationModule } from '../notification/notification.module';
import { CommentService } from './comment.service';
import { CommentResolver } from './comment.resolver';

@Module({
	imports: [
		MongooseModule.forFeature([{ name: 'Comment', schema: CommentSchema }]),
		AuthModule,
		MemberModule, // memberComments counter
		JobModule, // jobComments counter
		BoardArticleModule, // articleComments counter
		NotificationModule,
	],
	providers: [CommentService, CommentResolver],
})
export class CommentModule {}
