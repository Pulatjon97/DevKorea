import { Field, Int, ObjectType } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { JobCategory, JobLevel, JobLocation, JobStatus, JobType, WorkMode } from '../../enums/job.enum';
import { KoreanLevel } from '../../enums/member.enum';
import { TechStack } from '../../enums/skill.enum';
import { Member } from '../member/member';
import { MeLiked, TotalCounter } from '../common';

@ObjectType()
export class Job {
	@Field(() => String)
	_id: ObjectId;

	@Field(() => JobStatus)
	jobStatus: JobStatus;

	@Field(() => JobType)
	jobType: JobType;

	@Field(() => JobCategory)
	jobCategory: JobCategory;

	@Field(() => JobLevel)
	jobLevel: JobLevel;

	@Field(() => JobLocation)
	jobLocation: JobLocation;

	@Field(() => WorkMode)
	jobWorkMode: WorkMode;

	@Field(() => String)
	jobTitle: string;

	@Field(() => String)
	jobDesc: string;

	@Field(() => String, { nullable: true })
	jobAddress?: string;

	@Field(() => [TechStack])
	jobSkills: TechStack[];

	@Field(() => [String])
	jobBenefits: string[];

	@Field(() => Int, { description: 'Annual salary, million KRW' })
	jobSalaryMin: number;

	@Field(() => Int, { description: 'Annual salary, million KRW' })
	jobSalaryMax: number;

	@Field(() => Int)
	jobExperienceMin: number;

	@Field(() => KoreanLevel)
	jobKoreanLevel: KoreanLevel;

	@Field(() => Boolean)
	jobVisaSponsor: boolean;

	@Field(() => Date, { nullable: true })
	jobDeadline?: Date;

	@Field(() => Int)
	jobViews: number;

	@Field(() => Int)
	jobLikes: number;

	@Field(() => Int)
	jobComments: number;

	@Field(() => Int)
	jobApplications: number;

	@Field(() => Int)
	jobRank: number;

	@Field(() => String)
	memberId: ObjectId;

	@Field(() => Date, { nullable: true })
	closedAt?: Date;

	@Field(() => Date, { nullable: true })
	deletedAt?: Date;

	@Field(() => Date)
	createdAt: Date;

	@Field(() => Date)
	updatedAt: Date;

	/** from aggregation **/
	@Field(() => Member, { nullable: true, description: 'The company that posted the job' })
	memberData?: Member;

	@Field(() => [MeLiked], { nullable: true, description: 'Not empty when the logged-in member saved this job' })
	meLiked?: MeLiked[];

	@Field(() => Boolean, { nullable: true, description: 'True when the logged-in developer already applied' })
	meApplied?: boolean;
}

@ObjectType()
export class Jobs {
	@Field(() => [Job])
	list: Job[];

	@Field(() => [TotalCounter], { nullable: true })
	metaCounter: TotalCounter[];
}
