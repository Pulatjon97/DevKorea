import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import type { ObjectId } from 'mongoose';
import { Job, Jobs } from '../../libs/dto/job/job';
import { AllJobsInquiry, CompanyJobsInquiry, JobInput, JobsInquiry } from '../../libs/dto/job/job.input';
import { JobUpdate } from '../../libs/dto/job/job.update';
import { OrdinaryInquiry } from '../../libs/dto/common';
import { MemberType } from '../../libs/enums/member.enum';
import { shapeIntoMongoObjectId } from '../../libs/config';
import { AuthGuard } from '../auth/guards/auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { WithoutGuard } from '../auth/guards/without.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthMember } from '../auth/decorators/auth-member.decorator';
import { LikeService } from '../like/like.service';
import { ViewService } from '../view/view.service';
import { JobService } from './job.service';

@Resolver(() => Job)
export class JobResolver {
	constructor(
		private readonly jobService: JobService,
		private readonly likeService: LikeService,
		private readonly viewService: ViewService,
	) {}

	@Roles(MemberType.COMPANY)
	@UseGuards(RolesGuard)
	@Mutation(() => Job)
	public async createJob(@Args('input') input: JobInput, @AuthMember('_id') memberId: ObjectId): Promise<Job> {
		return await this.jobService.createJob(memberId, input);
	}

	@UseGuards(WithoutGuard)
	@Query(() => Job)
	public async getJob(@Args('jobId') input: string, @AuthMember('_id') memberId: ObjectId): Promise<Job> {
		return await this.jobService.getJob(memberId, shapeIntoMongoObjectId(input));
	}

	@Roles(MemberType.COMPANY)
	@UseGuards(RolesGuard)
	@Mutation(() => Job)
	public async updateJob(@Args('input') input: JobUpdate, @AuthMember('_id') memberId: ObjectId): Promise<Job> {
		input._id = shapeIntoMongoObjectId(input._id);
		return await this.jobService.updateJob(memberId, input);
	}

	@UseGuards(WithoutGuard)
	@Query(() => Jobs)
	public async getJobs(@Args('input') input: JobsInquiry, @AuthMember('_id') memberId: ObjectId): Promise<Jobs> {
		return await this.jobService.getJobs(memberId, input);
	}

	@Roles(MemberType.COMPANY)
	@UseGuards(RolesGuard)
	@Query(() => Jobs)
	public async getCompanyJobs(
		@Args('input') input: CompanyJobsInquiry,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Jobs> {
		return await this.jobService.getCompanyJobs(memberId, input);
	}

	/** Like = save for later. Call again to unsave. */
	@UseGuards(AuthGuard)
	@Mutation(() => Job)
	public async likeTargetJob(@Args('jobId') input: string, @AuthMember('_id') memberId: ObjectId): Promise<Job> {
		return await this.jobService.likeTargetJob(memberId, shapeIntoMongoObjectId(input));
	}

	@UseGuards(AuthGuard)
	@Query(() => Jobs)
	public async getSavedJobs(
		@Args('input') input: OrdinaryInquiry,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Jobs> {
		return await this.likeService.getFavoriteJobs(memberId, input);
	}

	@UseGuards(AuthGuard)
	@Query(() => Jobs)
	public async getVisitedJobs(
		@Args('input') input: OrdinaryInquiry,
		@AuthMember('_id') memberId: ObjectId,
	): Promise<Jobs> {
		return await this.viewService.getVisitedJobs(memberId, input);
	}

	/** ADMIN */

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Query(() => Jobs)
	public async getAllJobsByAdmin(@Args('input') input: AllJobsInquiry): Promise<Jobs> {
		return await this.jobService.getAllJobsByAdmin(input);
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Mutation(() => Job)
	public async updateJobByAdmin(@Args('input') input: JobUpdate): Promise<Job> {
		input._id = shapeIntoMongoObjectId(input._id);
		return await this.jobService.updateJobByAdmin(input);
	}

	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Mutation(() => Job)
	public async removeJobByAdmin(@Args('jobId') input: string): Promise<Job> {
		return await this.jobService.removeJobByAdmin(shapeIntoMongoObjectId(input));
	}
}
