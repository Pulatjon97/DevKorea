import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { Member } from '../../libs/dto/member/member';
import { Message } from '../../libs/enums/common.enum';
import { MemberStatus } from '../../libs/enums/member.enum';
import { shapeIntoMongoObjectId } from '../../libs/config';

/** What we put inside the JWT: just enough to find the member again */
export interface TokenPayload {
	_id: string;
	memberNick: string;
	memberType: string;
}

@Injectable()
export class AuthService {
	constructor(
		private readonly jwtService: JwtService,
		@InjectModel('Member') private readonly memberModel: Model<Member>,
	) {}

	public async hashPassword(memberPassword: string): Promise<string> {
		const salt = await bcrypt.genSalt(10);
		return await bcrypt.hash(memberPassword, salt);
	}

	public async comparePassword(password: string, hashedPassword: string): Promise<boolean> {
		return await bcrypt.compare(password, hashedPassword);
	}

	public async createToken(member: Member): Promise<string> {
		const payload: TokenPayload = {
			_id: String(member._id),
			memberNick: member.memberNick,
			memberType: member.memberType,
		};
		return await this.jwtService.signAsync(payload);
	}

	/** Verifies the token AND checks the member in the database (status and role are always fresh) */
	public async verifyToken(token: string): Promise<Member> {
		let payload: TokenPayload;
		try {
			payload = await this.jwtService.verifyAsync<TokenPayload>(token);
		} catch {
			throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
		}

		const member = await this.memberModel
			.findById(shapeIntoMongoObjectId(payload._id))
			.select('_id memberNick memberType memberStatus memberImage')
			.lean()
			.exec();

		if (!member) throw new UnauthorizedException(Message.NOT_AUTHENTICATED);
		if (member.memberStatus !== MemberStatus.ACTIVE) throw new UnauthorizedException(Message.BLOCKED_USER);
		return member as Member;
	}
}
