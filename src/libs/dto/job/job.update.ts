import { Field, InputType, Int } from '@nestjs/graphql';
import {
	ArrayMaxSize,
	ArrayMinSize,
	IsBoolean,
	IsDate,
	IsEnum,
	IsInt,
	IsNotEmpty,
	IsOptional,
	Length,
	Max,
	Min,
} from 'class-validator';
import type { ObjectId } from 'mongoose';
import { JobCategory, JobLevel, JobLocation, JobStatus, JobType, WorkMode } from '../../enums/job.enum';
import { KoreanLevel } from '../../enums/member.enum';
import { TechStack } from '../../enums/skill.enum';

@InputType()
export class JobUpdate {
	@IsNotEmpty()
	@Field(() => String)
	_id: ObjectId;

	@IsOptional()
	@Field(() => JobStatus, { nullable: true, description: 'CLOSED to stop applications, DELETE to remove' })
	jobStatus?: JobStatus;

	@IsOptional()
	@Field(() => JobType, { nullable: true })
	jobType?: JobType;

	@IsOptional()
	@Field(() => JobCategory, { nullable: true })
	jobCategory?: JobCategory;

	@IsOptional()
	@Field(() => JobLevel, { nullable: true })
	jobLevel?: JobLevel;

	@IsOptional()
	@Field(() => JobLocation, { nullable: true })
	jobLocation?: JobLocation;

	@IsOptional()
	@Field(() => WorkMode, { nullable: true })
	jobWorkMode?: WorkMode;

	@IsOptional()
	@Length(5, 100)
	@Field(() => String, { nullable: true })
	jobTitle?: string;

	@IsOptional()
	@Length(30, 5000)
	@Field(() => String, { nullable: true })
	jobDesc?: string;

	@IsOptional()
	@Length(3, 150)
	@Field(() => String, { nullable: true })
	jobAddress?: string;

	@IsOptional()
	@ArrayMinSize(1)
	@ArrayMaxSize(15)
	@IsEnum(TechStack, { each: true })
	@Field(() => [TechStack], { nullable: true })
	jobSkills?: TechStack[];

	@IsOptional()
	@ArrayMaxSize(20)
	@Length(2, 60, { each: true })
	@Field(() => [String], { nullable: true })
	jobBenefits?: string[];

	@IsOptional()
	@IsInt()
	@Min(0)
	@Max(1000)
	@Field(() => Int, { nullable: true })
	jobSalaryMin?: number;

	@IsOptional()
	@IsInt()
	@Min(0)
	@Max(1000)
	@Field(() => Int, { nullable: true })
	jobSalaryMax?: number;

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

	closedAt?: Date; // set by the server
	deletedAt?: Date; // set by the server
}
