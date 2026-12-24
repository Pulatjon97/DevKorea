import { Field, Int, ObjectType } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { ApplicationStatus, ChanceLevel } from '../../enums/application.enum';
import { TechStack } from '../../enums/skill.enum';
import { Job } from '../job/job';
import { Member } from '../member/member';
import { TotalCounter } from '../common';

/** How one applicant fits the job post; all numbers are 0-100 */
@ObjectType()
export class ApplicantMatch {
	@Field(() => Int, { description: 'Everything together: skills 55, experience 25, Korean 20' })
	score: number;

	@Field(() => Int, { description: 'Part of the required skills the applicant has' })
	skillScore: number;

	@Field(() => Int)
	experienceScore: number;

	@Field(() => Int)
	koreanScore: number;

	@Field(() => Boolean, { description: 'false: needs a visa and the job does not sponsor one' })
	visaOk: boolean;

	@Field(() => [TechStack])
	matchedSkills: TechStack[];

	@Field(() => [TechStack])
	missingSkills: TechStack[];
}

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

	@Field(() => ApplicantMatch, { nullable: true, description: 'Only in getCompanyApplications' })
	match?: ApplicantMatch;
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

@ObjectType()
export class ApplicantSkillStat {
	@Field(() => TechStack)
	skill: TechStack;

	@Field(() => Int, { description: 'Applicants who have it' })
	count: number;

	@Field(() => Int)
	percent: number;
}

/** All applicants of one job compared with what the job asks for */
@ObjectType()
export class JobApplicantStats {
	@Field(() => Int, { description: 'Without withdrawn applications' })
	applicants: number;

	@Field(() => Int)
	averageScore: number;

	@Field(() => Int)
	averageSkillScore: number;

	@Field(() => Int, { description: 'Applicants who have every required skill' })
	withAllSkills: number;

	@Field(() => [ApplicantSkillStat])
	skills: ApplicantSkillStat[];
}

/** Another candidate, without any name */
@ObjectType()
export class JobRival {
	@Field(() => Int)
	score: number;

	@Field(() => Int)
	skillScore: number;

	@Field(() => Int)
	skillsKnown: number;
}

/** One skill the job asks for */
@ObjectType()
export class JobMatchSkill {
	@Field(() => TechStack)
	skill: TechStack;

	@Field(() => Boolean, { description: 'Is it in my profile?' })
	mine: boolean;

	@Field(() => Int, {
		nullable: true,
		description: 'How many other candidates have it; null when there are fewer than 3',
	})
	rivalsWithSkill?: number | null;
}

/** How a developer compares with the other applicants of a job. Never says who they are. */
@ObjectType()
export class JobMatch {
	@Field(() => Int, { description: 'People who applied and did not withdraw (me too, if I applied)' })
	applicants: number;

	@Field(() => Boolean)
	applied: boolean;

	@Field(() => Int, { description: 'My place among the candidates, 1 = best match' })
	rank: number;

	@Field(() => Int, { description: 'Applicants still in the running, plus me' })
	candidates: number;

	@Field(() => Int, { description: 'My match with the job, 0-100' })
	score: number;

	@Field(() => Int, { nullable: true, description: 'Average match of the others; null when there are fewer than 3' })
	averageScore?: number | null;

	@Field(() => Int, { description: 'Estimated chance in %, from profiles only' })
	chance: number;

	@Field(() => ChanceLevel)
	chanceLevel: ChanceLevel;

	@Field(() => Int)
	skillScore: number;

	@Field(() => Int)
	experienceScore: number;

	@Field(() => Int)
	koreanScore: number;

	@Field(() => Boolean, { description: 'false: I need a visa and the company does not sponsor one' })
	visaOk: boolean;

	@Field(() => [JobMatchSkill])
	skills: JobMatchSkill[];

	@Field(() => [JobRival], { nullable: true, description: 'The others, best first; null when there are fewer than 3' })
	rivals?: JobRival[] | null;
}
