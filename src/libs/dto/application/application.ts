import { Field, ObjectType } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { ApplicationStatus } from '../../enums/application.enum';
import { Job } from '../job/job';
import { Member } from '../member/member';
import { TotalCounter } from '../common';

@ObjectType()
export class Application {
	@Field(() => String)
	_id: ObjectId;

	@Field(() => ApplicationStatus)
	applicationStatus: ApplicationStatus;

	@Field(() => String)
	coverLetter: string;

	@Field(() => String, { nullable: true })
	resumeUrl?: string;

	@Field(() => String, { nullable: true, description: 'Private note; only the company sees it' })
	companyNote?: string;

	@Field(() => String)
	jobId: ObjectId;

	@Field(() => String)
	memberId: ObjectId;

	@Field(() => String)
	companyId: ObjectId;

	@Field(() => Date)
	createdAt: Date;

	@Field(() => Date)
	updatedAt: Date;

	/** from aggregation **/
	@Field(() => Job, { nullable: true })
	jobData?: Job;

	@Field(() => Member, { nullable: true, description: 'The applicant' })
	memberData?: Member;

	@Field(() => Member, { nullable: true, description: 'The company' })
	companyData?: Member;
}

@ObjectType()
export class Applications {
	@Field(() => [Application])
	list: Application[];

	@Field(() => [TotalCounter], { nullable: true })
	metaCounter: TotalCounter[];
}

/** Counts per status for a company dashboard */
@ObjectType()
export class ApplicationStat {
	@Field(() => ApplicationStatus)
	applicationStatus: ApplicationStatus;

	@Field(() => Number)
	count: number;
}
