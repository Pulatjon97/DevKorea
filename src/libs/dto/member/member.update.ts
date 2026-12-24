import { Type } from 'class-transformer';
import { Field, InputType, Int } from '@nestjs/graphql';
import {
	ArrayMaxSize,
	IsBoolean,
	IsEmail,
	IsEnum,
	IsInt,
	IsNotEmpty,
	IsOptional,
	IsUrl,
	Length,
	Matches,
	Max,
	Min,
	ValidateNested,
} from 'class-validator';
import type { ObjectId } from 'mongoose';
import { CompanySize, FreezePeriod, KoreanLevel, MemberStatus } from '../../enums/member.enum';
import { JobLocation } from '../../enums/job.enum';
import { TechStack } from '../../enums/skill.enum';

@InputType()
export class SkillLevelInput {
	@IsEnum(TechStack)
	@Field(() => TechStack)
	skill: TechStack;

	@IsInt()
	@Min(1)
	@Max(100)
	@Field(() => Int)
	level: number;
}

/** A member edits their own profile (id comes from the token) */
@InputType()
export class MemberUpdate {
	@IsOptional()
	@Length(3, 20)
	@Matches(/^[a-zA-Z0-9_]+$/)
	@Field(() => String, { nullable: true })
	memberNick?: string;

	@IsOptional()
	@Matches(/^\+?[0-9-]{8,20}$/)
	@Field(() => String, { nullable: true })
	memberPhone?: string;

	@IsOptional()
	@IsEmail()
	@Field(() => String, { nullable: true })
	memberEmail?: string;

	@IsOptional()
	@Length(2, 60)
	@Field(() => String, { nullable: true })
	memberFullName?: string;

	@IsOptional()
	@Field(() => String, { nullable: true })
	memberImage?: string;

	@IsOptional()
	@Length(0, 1000)
	@Field(() => String, { nullable: true })
	memberDesc?: string;

	@IsOptional()
	@Field(() => JobLocation, { nullable: true })
	memberLocation?: JobLocation;

	@IsOptional()
	@Length(2, 60)
	@Field(() => String, { nullable: true })
	memberTitle?: string;

	@IsOptional()
	@ArrayMaxSize(50)
	@IsEnum(TechStack, { each: true })
	@Field(() => [TechStack], { nullable: true })
	memberSkills?: TechStack[];

	@IsOptional()
	@ArrayMaxSize(50)
	@ValidateNested({ each: true })
	@Type(() => SkillLevelInput)
	@Field(() => [SkillLevelInput], { nullable: true })
	memberSkillLevels?: SkillLevelInput[];

	@IsOptional()
	@IsInt()
	@Min(0)
	@Max(50)
	@Field(() => Int, { nullable: true })
	memberExperience?: number;

	@IsOptional()
	@Field(() => KoreanLevel, { nullable: true })
	memberKoreanLevel?: KoreanLevel;

	@IsOptional()
	@IsBoolean()
	@Field(() => Boolean, { nullable: true })
	memberOpenToWork?: boolean;

	@IsOptional()
	@IsBoolean()
	@Field(() => Boolean, { nullable: true })
	memberNeedsVisa?: boolean;

	@IsOptional()
	@IsUrl()
	@Field(() => String, { nullable: true })
	memberGithub?: string;

	@IsOptional()
	@IsUrl()
	@Field(() => String, { nullable: true })
	memberPortfolio?: string;

	@IsOptional()
	@Length(2, 60)
	@Field(() => String, { nullable: true })
	companyName?: string;

	@IsOptional()
	@Field(() => CompanySize, { nullable: true })
	companySize?: CompanySize;

	@IsOptional()
	@IsUrl()
	@Field(() => String, { nullable: true })
	companyWebsite?: string;

	@IsOptional()
	@Length(2, 60)
	@Field(() => String, { nullable: true })
	companyIndustry?: string;
}

/**
 * Admin changes another member's status or profile (all profile fields are inherited).
 * The role is not here on purpose: the site has one admin, chosen with `npm run make-admin`.
 */
@InputType()
export class MemberUpdateByAdmin extends MemberUpdate {
	@IsNotEmpty()
	@Field(() => String)
	_id: ObjectId;

	@IsOptional()
	@Field(() => MemberStatus, { nullable: true })
	memberStatus?: MemberStatus;

	@IsOptional()
	@IsEnum(FreezePeriod)
	@Field(() => FreezePeriod, { nullable: true, description: 'Required when memberStatus is FREEZE' })
	freezePeriod?: FreezePeriod;
}
