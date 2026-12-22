import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { MemberModule } from './member/member.module';
import { JobModule } from './job/job.module';
import { ApplicationModule } from './application/application.module';
import { BoardArticleModule } from './board-article/board-article.module';
import { CommentModule } from './comment/comment.module';
import { LikeModule } from './like/like.module';
import { ViewModule } from './view/view.module';
import { FollowModule } from './follow/follow.module';
import { NotificationModule } from './notification/notification.module';
import { NoticeModule } from './notice/notice.module';
import { UploadModule } from './upload/upload.module';
import { BatchModule } from './batch/batch.module';

@Module({
	imports: [
		AuthModule,
		MemberModule,
		JobModule,
		ApplicationModule,
		BoardArticleModule,
		CommentModule,
		LikeModule,
		ViewModule,
		FollowModule,
		NotificationModule,
		NoticeModule,
		UploadModule,
		BatchModule,
	],
})
export class ComponentsModule {}
