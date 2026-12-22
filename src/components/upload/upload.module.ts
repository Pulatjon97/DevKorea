import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { UploadResolver } from './upload.resolver';

@Module({
	imports: [AuthModule],
	providers: [UploadResolver],
})
export class UploadModule {}
