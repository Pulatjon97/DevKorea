import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import {
	Application,
	Applications,
	ApplicationStat,
	JobApplicantStats,
	JobMatch,
} from '../../libs/dto/application/application';
import {
	ApplicationInput,
	ApplicationStatusUpdate,
	CompanyApplicationsInquiry,
	MyApplicationsInquiry,
} from '../../libs/dto/application/application.input';
import { MemberType } from '../../libs/enums/member.enum';
import { shapeIntoMongoObjectId } from '../../libs/config';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthMember } from '../auth/decorators/auth-member.decorator';
import { ApplicationService } from './application.service';

@Resolver(() => Application)
export class ApplicationResolver {
	constructor(private readonly applicationService: ApplicationService) {}

	/** DEVELOPER */

	@Roles(MemberType.DEVELOPER)
	@UseGuards(RolesGuard)
	@Mutation(() => Application)
	public async applyToJob(
		@Args('input') input: ApplicationInput,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Application> {
		return await this.applicationService.applyToJob(memberId, input);
	}

	@Roles(MemberType.DEVELOPER)
	@UseGuards(RolesGuard)
	@Query(() => Applications)
	public async getMyApplications(
		@Args('input') input: MyApplicationsInquiry,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Applications> {
		return await this.applicationService.getMyApplications(memberId, input);
	}

	@Roles(MemberType.DEVELOPER)
	@UseGuards(RolesGuard)
	@Mutation(() => Application)
	public async withdrawApplication(
		@Args('applicationId') input: string,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Application> {
		return await this.applicationService.withdrawApplication(memberId, shapeIntoMongoObjectId(input));
	}

	@Roles(MemberType.DEVELOPER)
	@UseGuards(RolesGuard)
	@Query(() => JobMatch, { description: 'My match, rank and estimated chance among the applicants of a job' })
	public async getJobMatch(@Args('jobId') input: string, @AuthMember('_id') memberId: ObjectId): Promise<JobMatch> {
		return await this.applicationService.getJobMatch(memberId, shapeIntoMongoObjectId(input));
	}

	/** BOTH: the applicant or the company */

	@UseGuards(AuthGuard)
	@Query(() => Application)
	public async getApplication(
		@Args('applicationId') input: string,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Application> {
		return await this.applicationService.getApplication(memberId, shapeIntoMongoObjectId(input));
	}

	/** COMPANY */

	@Roles(MemberType.COMPANY)
	@UseGuards(RolesGuard)
	@Query(() => Applications)
	public async getCompanyApplications(
		@Args('input') input: CompanyApplicationsInquiry,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Applications> {
		return await this.applicationService.getCompanyApplications(memberId, input);
	}

	@Roles(MemberType.COMPANY)
	@UseGuards(RolesGuard)
	@Mutation(() => Application)
	public async updateApplicationStatus(
		@Args('input') input: ApplicationStatusUpdate,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Application> {
		return await this.applicationService.updateApplicationStatus(memberId, input);
	}

	@Roles(MemberType.COMPANY)
	@UseGuards(RolesGuard)
	@Query(() => JobApplicantStats, { description: 'How the applicants of my job fit what it asks for' })
	public async getJobApplicantStats(
		@Args('jobId') input: string,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<JobApplicantStats> {
		return await this.applicationService.getJobApplicantStats(memberId, shapeIntoMongoObjectId(input));
	}

	@Roles(MemberType.COMPANY)
	@UseGuards(RolesGuard)
	@Query(() => [ApplicationStat])
	public async getApplicationStats(
		@AuthMember('_id') memberId: ObjectId,
		@Args('jobId', { nullable: true }) jobId?: string,
	): Promise<ApplicationStat[]> {
		const targetJobId = jobId ? shapeIntoMongoObjectId(jobId) : undefined;
		if (targetJobId) await this.applicationService.assertCompanyOwnsJob(memberId, targetJobId);
		return await this.applicationService.getApplicationStats(memberId, targetJobId);
	}
}
