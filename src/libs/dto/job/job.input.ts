import { Type } from 'class-transformer';
import { Field, InputType, Int } from '@nestjs/graphql';
import {
	ArrayMaxSize,
	ArrayMinSize,
	IsBoolean,
	IsDate,
	IsEnum,
	IsIn,
	IsInt,
	IsMongoId,
	IsNotEmpty,
	IsOptional,
	Length,
	Max,
	Min,
	ValidateNested,
} from 'class-validator';
import type { ObjectId } from 'mongoose';
import { JobCategory, JobLevel, JobLocation, JobStatus, JobType, WorkMode } from '../../enums/job.enum';
import { KoreanLevel } from '../../enums/member.enum';
import { TechStack } from '../../enums/skill.enum';
import { Direction } from '../../enums/common.enum';
import { availableJobSorts } from '../../config';

@InputType()
export class JobInput {
	@IsNotEmpty()
	@Field(() => JobType)
	jobType: JobType;

	@IsNotEmpty()
	@Field(() => JobCategory)
	jobCategory: JobCategory;

	@IsNotEmpty()
	@Field(() => JobLevel)
	jobLevel: JobLevel;

	@IsNotEmpty()
	@Field(() => JobLocation)
	jobLocation: JobLocation;

	@IsOptional()
	@Field(() => WorkMode, { nullable: true })
	jobWorkMode?: WorkMode;

	@IsNotEmpty()
	@Length(5, 100)
	@Field(() => String)
	jobTitle: string;

	@IsNotEmpty()
	@Length(30, 5000)
	@Field(() => String)
	jobDesc: string;

	@IsOptional()
	@Length(3, 150)
	@Field(() => String, { nullable: true })
	jobAddress?: string;

	@ArrayMinSize(1)
	@ArrayMaxSize(15)
	@IsEnum(TechStack, { each: true })
	@Field(() => [TechStack])
	jobSkills: TechStack[];

	@IsOptional()
	@ArrayMaxSize(20)
	@Length(2, 60, { each: true })
	@Field(() => [String], { nullable: true })
	jobBenefits?: string[];

	@IsNotEmpty()
	@IsInt()
	@Min(0)
	@Max(1000)
	@Field(() => Int, { description: 'Annual salary, million KRW' })
	jobSalaryMin: number;

	@IsNotEmpty()
	@IsInt()
	@Min(0)
	@Max(1000)
	@Field(() => Int, { description: 'Annual salary, million KRW' })
	jobSalaryMax: number;

	@IsOptional()
	@IsInt()
	@Min(0)
	@Max(30)
	@Field(() => Int, { nullable: true })
	jobExperienceMin?: number;

	@IsOptional()
	@Field(() => KoreanLevel, { nullable: true })
	jobKoreanLevel?: KoreanLevel;

	@IsOptional()
	@IsBoolean()
	@Field(() => Boolean, { nullable: true })
	jobVisaSponsor?: boolean;

	@IsOptional()
	@IsDate()
	@Field(() => Date, { nullable: true })
	jobDeadline?: Date;

	memberId?: ObjectId; // set from the token, never from the client
}

@InputType()
export class SalaryRange {
	@IsInt()
	@Min(0)
	@Field(() => Int)
	start: number;

	@IsInt()
	@Min(0)
	@Field(() => Int)
	end: number;
}

/** Public job search */
@InputType()
class JobSearch {
	@IsOptional()
	@IsMongoId()
	@Field(() => String, { nullable: true, description: 'Only jobs of this company' })
	memberId?: ObjectId;

	@IsOptional()
	@Length(1, 50)
	@Field(() => String, { nullable: true, description: 'Searches the job title' })
	text?: string;

	@IsOptional()
	@IsEnum(JobCategory, { each: true })
	@Field(() => [JobCategory], { nullable: true })
	categoryList?: JobCategory[];

	@IsOptional()
	@IsEnum(JobType, { each: true })
	@Field(() => [JobType], { nullable: true })
	typeList?: JobType[];

	@IsOptional()
	@IsEnum(JobLevel, { each: true })
	@Field(() => [JobLevel], { nullable: true })
	levelList?: JobLevel[];

	@IsOptional()
	@IsEnum(JobLocation, { each: true })
	@Field(() => [JobLocation], { nullable: true })
	locationList?: JobLocation[];

	@IsOptional()
	@IsEnum(WorkMode, { each: true })
	@Field(() => [WorkMode], { nullable: true })
	workModeList?: WorkMode[];

	@IsOptional()
	@ArrayMaxSize(15)
	@IsEnum(TechStack, { each: true })
	@Field(() => [TechStack], { nullable: true, description: 'Jobs that use at least one of these' })
	skillList?: TechStack[];

	@IsOptional()
	@ValidateNested()
	@Type(() => SalaryRange)
	@Field(() => SalaryRange, { nullable: true, description: 'Jobs whose salary range overlaps this one' })
	salaryRange?: SalaryRange;

	@IsOptional()
	@IsBoolean()
	@Field(() => Boolean, { nullable: true, description: 'Only jobs that sponsor E-7 visas' })
	visaSponsor?: boolean;

	@IsOptional()
	@Field(() => KoreanLevel, {
		nullable: true,
		description: 'My Korean level: hides jobs that need a higher level',
	})
	myKoreanLevel?: KoreanLevel;

	@IsOptional()
	@IsInt()
	@Min(0)
	@Max(50)
	@Field(() => Int, { nullable: true, description: 'My years of experience: hides jobs that need more' })
	myExperience?: number;
}

@InputType()
export class JobsInquiry {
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
	@IsIn(availableJobSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@ValidateNested()
	@Type(() => JobSearch)
	@Field(() => JobSearch)
	search: JobSearch;
}

/** A company's own jobs (all statuses except DELETE) */
@InputType()
class CompanyJobSearch {
	@IsOptional()
	@IsIn([JobStatus.ACTIVE, JobStatus.CLOSED])
	@Field(() => JobStatus, { nullable: true })
	jobStatus?: JobStatus;
}

@InputType()
export class CompanyJobsInquiry {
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
	@IsIn(availableJobSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@ValidateNested()
	@Type(() => CompanyJobSearch)
	@Field(() => CompanyJobSearch)
	search: CompanyJobSearch;
}

/** ADMIN: every job */
@InputType()
class AdminJobSearch {
	@IsOptional()
	@Field(() => JobStatus, { nullable: true })
	jobStatus?: JobStatus;

	@IsOptional()
	@IsEnum(JobLocation, { each: true })
	@Field(() => [JobLocation], { nullable: true })
	locationList?: JobLocation[];
}

@InputType()
export class AllJobsInquiry {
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
	@IsIn(availableJobSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@ValidateNested()
	@Type(() => AdminJobSearch)
	@Field(() => AdminJobSearch)
	search: AdminJobSearch;
}
