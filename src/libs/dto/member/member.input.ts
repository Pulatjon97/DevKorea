import { Type } from 'class-transformer';
import { Field, InputType, Int } from '@nestjs/graphql';
import {
	ArrayMaxSize,
	IsBoolean,
	IsEnum,
	IsIn,
	IsInt,
	IsNotEmpty,
	IsOptional,
	Length,
	Matches,
	Max,
	Min,
	ValidateNested,
} from 'class-validator';
import { CompanySize, KoreanLevel, MemberAuthType, MemberStatus, MemberType } from '../../enums/member.enum';
import { JobLocation } from '../../enums/job.enum';
import { TechStack } from '../../enums/skill.enum';
import { Direction } from '../../enums/common.enum';
import { availableCompanySorts, availableDeveloperSorts, availableMemberSorts } from '../../config';

@InputType()
export class MemberInput {
	@IsNotEmpty()
	@Length(3, 20)
	@Matches(/^[a-zA-Z0-9_]+$/, { message: 'memberNick may contain only letters, numbers and _' })
	@Field(() => String)
	memberNick: string;

	@IsNotEmpty()
	@Length(6, 30)
	@Field(() => String)
	memberPassword: string;

	@IsNotEmpty()
	@Matches(/^\+?[0-9-]{8,20}$/, { message: 'memberPhone must be a phone number like 010-1234-5678' })
	@Field(() => String)
	memberPhone: string;

	/** Only DEVELOPER or COMPANY can sign up. Admins are created in the database. */
	@IsOptional()
	@IsIn([MemberType.DEVELOPER, MemberType.COMPANY])
	@Field(() => MemberType, { nullable: true })
	memberType?: MemberType;

	@IsOptional()
	@Field(() => MemberAuthType, { nullable: true })
	memberAuthType?: MemberAuthType;

	/** Required when memberType is COMPANY (checked in the service) */
	@IsOptional()
	@Length(2, 60)
	@Field(() => String, { nullable: true })
	companyName?: string;
}

@InputType()
export class LoginInput {
	@IsNotEmpty()
	@Length(3, 20)
	@Field(() => String)
	memberNick: string;

	@IsNotEmpty()
	@Length(6, 30)
	@Field(() => String)
	memberPassword: string;
}

/** DEVELOPERS: talent search used by companies */
@InputType()
class DeveloperSearch {
	@IsOptional()
	@Length(1, 50)
	@Field(() => String, { nullable: true })
	text?: string;

	@IsOptional()
	@ArrayMaxSize(15)
	@IsEnum(TechStack, { each: true })
	@Field(() => [TechStack], { nullable: true })
	skillList?: TechStack[];

	@IsOptional()
	@IsEnum(JobLocation, { each: true })
	@Field(() => [JobLocation], { nullable: true })
	locationList?: JobLocation[];

	@IsOptional()
	@IsEnum(KoreanLevel, { each: true })
	@Field(() => [KoreanLevel], { nullable: true })
	koreanLevelList?: KoreanLevel[];

	@IsOptional()
	@IsInt()
	@Min(0)
	@Max(50)
	@Field(() => Int, { nullable: true })
	experienceMin?: number;

	@IsOptional()
	@IsBoolean()
	@Field(() => Boolean, { nullable: true })
	openToWork?: boolean;
}

@InputType()
export class DevelopersInquiry {
	@IsNotEmpty()
	@IsInt()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@IsInt()
	@Min(1)
	@Max(100)
	@Field(() => Int)
	limit: number;

	@IsOptional()
	@IsIn(availableDeveloperSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@ValidateNested()
	@Type(() => DeveloperSearch)
	@Field(() => DeveloperSearch)
	search: DeveloperSearch;
}

/** COMPANIES directory */
@InputType()
class CompanySearch {
	@IsOptional()
	@Length(1, 50)
	@Field(() => String, { nullable: true })
	text?: string;

	@IsOptional()
	@IsEnum(JobLocation, { each: true })
	@Field(() => [JobLocation], { nullable: true })
	locationList?: JobLocation[];

	@IsOptional()
	@IsEnum(CompanySize, { each: true })
	@Field(() => [CompanySize], { nullable: true })
	sizeList?: CompanySize[];
}

@InputType()
export class CompaniesInquiry {
	@IsNotEmpty()
	@IsInt()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@IsInt()
	@Min(1)
	@Max(100)
	@Field(() => Int)
	limit: number;

	@IsOptional()
	@IsIn(availableCompanySorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@ValidateNested()
	@Type(() => CompanySearch)
	@Field(() => CompanySearch)
	search: CompanySearch;
}

/** ADMIN: every member */
@InputType()
class MemberSearch {
	@IsOptional()
	@Field(() => MemberStatus, { nullable: true })
	memberStatus?: MemberStatus;

	@IsOptional()
	@Field(() => MemberType, { nullable: true })
	memberType?: MemberType;

	@IsOptional()
	@Length(1, 50)
	@Field(() => String, { nullable: true })
	text?: string;
}

@InputType()
export class MembersInquiry {
	@IsNotEmpty()
	@IsInt()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@IsInt()
	@Min(1)
	@Max(100)
	@Field(() => Int)
	limit: number;

	@IsOptional()
	@IsIn(availableMemberSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@ValidateNested()
	@Type(() => MemberSearch)
	@Field(() => MemberSearch)
	search: MemberSearch;
}
