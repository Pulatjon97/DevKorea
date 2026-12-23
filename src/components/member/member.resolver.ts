import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { Member, Members } from '../../libs/dto/member/member';
import {
	CompaniesInquiry,
	DevelopersInquiry,
	LoginInput,
	MemberInput,
	MembersInquiry,
} from '../../libs/dto/member/member.input';
import { MemberUpdate, MemberUpdateByAdmin } from '../../libs/dto/member/member.update';
import { MemberType } from '../../libs/enums/member.enum';
import { shapeIntoMongoObjectId } from '../../libs/config';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { WithoutGuard } from '../auth/guards/without.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthMember } from '../auth/decorators/auth-member.decorator';
import { MemberService } from './member.service';

@Resolver(() => Member)
export class MemberResolver {
	constructor(private readonly memberService: MemberService) {}

	@Mutation(() => Member)
	public async signup(@Args('input') input: MemberInput): Promise<Member> {
		return await this.memberService.signup(input);
	}

	@Mutation(() => Member)
	public async login(@Args('input') input: LoginInput): Promise<Member> {
		return await this.memberService.login(input);
	}

	@UseGuards(AuthGuard)
	@Query(() => Member)
	public async getMyProfile(@AuthMember('_id') memberId: ObjectId): Promise<Member> {
		return await this.memberService.getMyProfile(memberId);
	}

	@UseGuards(AuthGuard)
	@Mutation(() => Member)
	public async updateMember(
		@Args('input') input: MemberUpdate,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Member> {
		return await this.memberService.updateMember(memberId, input);
	}

	@UseGuards(WithoutGuard)
	@Query(() => Member)
	public async getMember(@Args('memberId') input: string, @AuthMember('_id') memberId: ObjectId): Promise<Member> {
		return await this.memberService.getMember(memberId, shapeIntoMongoObjectId(input));
	}

	@UseGuards(WithoutGuard)
	@Query(() => Members)
	public async getDevelopers(
		@Args('input') input: DevelopersInquiry,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Members> {
		return await this.memberService.getDevelopers(memberId, input);
	}

	@UseGuards(WithoutGuard)
	@Query(() => Members)
	public async getCompanies(
		@Args('input') input: CompaniesInquiry,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Members> {
		return await this.memberService.getCompanies(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Mutation(() => Member)
	public async likeTargetMember(
		@Args('memberId') input: string,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Member> {
		return await this.memberService.likeTargetMember(memberId, shapeIntoMongoObjectId(input));
	}

	/** ADMIN */

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Query(() => Members)
	public async getAllMembersByAdmin(@Args('input') input: MembersInquiry): Promise<Members> {
		return await this.memberService.getAllMembersByAdmin(input);
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Mutation(() => Member)
	public async updateMemberByAdmin(
		@Args('input') input: MemberUpdateByAdmin,
		@AuthMember('_id') adminId: ObjectId,
	): Promise<Member> {
		input._id = shapeIntoMongoObjectId(input._id);
		return await this.memberService.updateMemberByAdmin(adminId, input);
	}
}
