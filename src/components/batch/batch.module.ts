import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { JobModule } from '../job/job.module';
import { MemberModule } from '../member/member.module';
import { BatchService } from './batch.service';
import { BatchResolver } from './batch.resolver';

@Module({
	imports: [AuthModule, JobModule, MemberModule],
	providers: [BatchService, BatchResolver],
})
export class BatchModule {}
