import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MongooseModule } from '@nestjs/mongoose';
import MemberSchema from '../../schemas/Member.model';
import { AuthService } from './auth.service';

@Module({
	imports: [
		JwtModule.registerAsync({
			useFactory: () => ({
				secret: process.env.SECRET_TOKEN,
				signOptions: { expiresIn: process.env.TOKEN_EXPIRES_IN ?? '30d' },
			}),
		}),
		// AuthService reads the member on every request, so a blocked member is stopped at once
		MongooseModule.forFeature([{ name: 'Member', schema: MemberSchema }]),
	],
	providers: [AuthService],
	exports: [AuthService],
})
export class AuthModule {}
