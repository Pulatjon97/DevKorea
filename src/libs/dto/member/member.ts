import { Field, Int, ObjectType } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { CompanySize, KoreanLevel, MemberAuthType, MemberStatus, MemberType } from '../../enums/member.enum';
import { JobLocation } from '../../enums/job.enum';
import { TechStack } from '../../enums/skill.enum';
import { MeFollowed, MeLiked, TotalCounter } from '../common';

/** How well a developer knows one skill */
@ObjectType()
export class SkillLevel {
	@Field(() => TechStack)
	skill: TechStack;

	@Field(() => Int, { description: '1-100 %' })
	level: number;
}

@ObjectType()
export class Member {
	@Field(() => String)
	_id: ObjectId;

	@Field(() => MemberType)
	memberType: MemberType;

	@Field(() => MemberStatus)
	memberStatus: MemberStatus;

	@Field(() => Date, { nullable: true, description: 'When a frozen account becomes active again' })
	memberFrozenUntil?: Date;

	@Field(() => MemberAuthType)
	memberAuthType: MemberAuthType;

	@Field(() => String, { nullable: true, description: 'Only visible to the member themself and admins' })
	memberPhone?: string;

	@Field(() => String)
	memberNick: string;

	memberPassword?: string; // never exposed through GraphQL

	@Field(() => String, { nullable: true })
	memberEmail?: string;

	@Field(() => String, { nullable: true })
	memberFullName?: string;

	@Field(() => String, { nullable: true })
	memberImage?: string;

	@Field(() => String, { nullable: true })
	memberDesc?: string;

	@Field(() => JobLocation, { nullable: true })
	memberLocation?: JobLocation;

	/** DEVELOPER */
	@Field(() => String, { nullable: true })
	memberTitle?: string;

	@Field(() => [TechStack], { nullable: true })
	memberSkills?: TechStack[];

	@Field(() => [SkillLevel], { nullable: true })
	memberSkillLevels?: SkillLevel[];

	@Field(() => Int, { nullable: true })
	memberExperience?: number;

	@Field(() => KoreanLevel, { nullable: true })
	memberKoreanLevel?: KoreanLevel;

	@Field(() => Boolean, { nullable: true })
	memberOpenToWork?: boolean;

	@Field(() => Boolean, { nullable: true })
	memberNeedsVisa?: boolean;

	@Field(() => String, { nullable: true })
	memberGithub?: string;

	@Field(() => String, { nullable: true })
	memberPortfolio?: string;

	/** COMPANY */
	@Field(() => String, { nullable: true })
	companyName?: string;

	@Field(() => CompanySize, { nullable: true })
	companySize?: CompanySize;

	@Field(() => String, { nullable: true })
	companyWebsite?: string;

	@Field(() => String, { nullable: true })
	companyIndustry?: string;

	/** Counters */
	@Field(() => Int)
	memberJobs: number;

	@Field(() => Int)
	memberArticles: number;

	@Field(() => Int)
	memberFollowers: number;

	@Field(() => Int)
	memberFollowings: number;

	@Field(() => Int)
	memberPoints: number;

	@Field(() => Int)
	memberLikes: number;

	@Field(() => Int)
	memberViews: number;

	@Field(() => Int)
	memberComments: number;

	@Field(() => Int)
	memberRank: number;

	@Field(() => Int)
	memberWarnings: number;

	@Field(() => Int)
	memberBlocks: number;

	@Field(() => Date, { nullable: true })
	deletedAt?: Date;

	@Field(() => Date)
	createdAt: Date;

	@Field(() => Date)
	updatedAt: Date;

	/** Only filled by signup / login */
	@Field(() => String, { nullable: true })
	accessToken?: string;

	/** from aggregation **/
	@Field(() => [MeLiked], { nullable: true })
	meLiked?: MeLiked[];

	@Field(() => [MeFollowed], { nullable: true })
	meFollowed?: MeFollowed[];
}

@ObjectType()
export class Members {
	@Field(() => [Member])
	list: Member[];

	@Field(() => [TotalCounter], { nullable: true })
	metaCounter: TotalCounter[];
}
