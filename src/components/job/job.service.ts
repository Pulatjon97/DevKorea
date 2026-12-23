import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { ObjectId } from 'mongoose';
import { Job, Jobs } from '../../libs/dto/job/job';
import { AllJobsInquiry, CompanyJobsInquiry, JobInput, JobsInquiry } from '../../libs/dto/job/job.input';
import { JobUpdate } from '../../libs/dto/job/job.update';
import { Application } from '../../libs/dto/application/application';
import { Direction, Message } from '../../libs/enums/common.enum';
import { JobStatus } from '../../libs/enums/job.enum';
import { ViewGroup } from '../../libs/enums/view.enum';
import { LikeGroup } from '../../libs/enums/like.enum';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';
import { JOB_RANK_WEIGHTS, lookupAuthMemberLiked, lookupMember } from '../../libs/config';
import { StatisticModifier, T } from '../../libs/types/common';
import { MemberService } from '../member/member.service';
import { ViewService } from '../view/view.service';
import { LikeService } from '../like/like.service';
import { NotificationService } from '../notification/notification.service';
import { buildJobsMatch } from './job.filters';

const COMPANY_PRIVATE = { 'memberData.memberPassword': 0, 'memberData.memberPhone': 0 };

@Injectable()
export class JobService {
	constructor(
		@InjectModel('Job') private readonly jobModel: Model<Job>,
		@InjectModel('Application') private readonly applicationModel: Model<Application>,
		private readonly memberService: MemberService,
		private readonly viewService: ViewService,
		private readonly likeService: LikeService,
		private readonly notificationService: NotificationService,
	) {}

	public async createJob(memberId: ObjectId, input: JobInput): Promise<Job> {
		this.checkSalary(input.jobSalaryMin, input.jobSalaryMax);
		this.checkDeadline(input.jobDeadline);
		input.memberId = memberId;

		try {
			const result = await this.jobModel.create(input);
			await this.memberService.memberStatsEditor({ _id: memberId, targetKey: 'memberJobs', modifier: 1 });
			return result;
		} catch (err) {
			throw new BadRequestException(err?.message ?? Message.CREATE_FAILED);
		}
	}

	/** One job. Logged-in visitors add a view (once) and get meLiked / meApplied. */
	public async getJob(memberId: ObjectId | null, jobId: ObjectId): Promise<Job> {
		const job = (await this.jobModel
			.findOne({ _id: jobId, jobStatus: { $in: [JobStatus.ACTIVE, JobStatus.CLOSED] } })
			.lean()
			.exec()) as Job;
		if (!job) throw new NotFoundException(Message.NO_DATA_FOUND);

		if (memberId) {
			const newView = await this.viewService.recordView({ memberId, viewRefId: jobId, viewGroup: ViewGroup.JOB });
			if (newView) {
				await this.jobStatsEditor({ _id: jobId, targetKey: 'jobViews', modifier: 1 });
				job.jobViews++;
			}
			job.meLiked = await this.likeService.checkLikeExistence(memberId, jobId);
			job.meApplied = !!(await this.applicationModel.exists({ jobId, memberId }).exec());
		}

		job.memberData = await this.memberService.getMember(null, job.memberId);
		return job;
	}

	public async updateJob(memberId: ObjectId, input: JobUpdate): Promise<Job> {
		const { _id, jobStatus } = input;
		const current = await this.jobModel
			.findOne({ _id, memberId, jobStatus: { $ne: JobStatus.DELETE } })
			.lean()
			.exec();
		if (!current) throw new NotFoundException(Message.NO_DATA_FOUND);

		this.checkSalary(input.jobSalaryMin ?? current.jobSalaryMin, input.jobSalaryMax ?? current.jobSalaryMax);
		if (input.jobDeadline) this.checkDeadline(input.jobDeadline);

		const { _id: _ignored, ...update }: T = input; // never $set _id
		if (jobStatus === JobStatus.CLOSED) update.closedAt = new Date();
		if (jobStatus === JobStatus.ACTIVE) update.closedAt = null; // reopened
		if (jobStatus === JobStatus.DELETE) update.deletedAt = new Date();

		const result = await this.jobModel
			.findOneAndUpdate({ _id, memberId, jobStatus: { $ne: JobStatus.DELETE } }, update, {
				new: true,
				runValidators: true,
			})
			.exec();
		if (!result) throw new BadRequestException(Message.UPDATE_FAILED);

		if (jobStatus === JobStatus.DELETE) {
			await this.memberService.memberStatsEditor({ _id: memberId, targetKey: 'memberJobs', modifier: -1 });
		}
		return result;
	}

	/** Public job search with all filters */
	public async getJobs(memberId: ObjectId | null, input: JobsInquiry): Promise<Jobs> {
		const match = buildJobsMatch(input.search);
		// jobs of blocked or frozen companies disappear from search, and come back when the company is active again
		const hiddenIds = await this.memberService.getHiddenMemberIds();
		if (hiddenIds.length) match.$and = [{ memberId: { $nin: hiddenIds } }];
		const sort: T = { [input.sort ?? 'createdAt']: input.direction ?? Direction.DESC, _id: -1 };

		const result: T[] = await this.jobModel
			.aggregate([
				{ $match: match },
				{ $sort: sort },
				{
					$facet: {
						list: [
							{ $skip: (input.page - 1) * input.limit },
							{ $limit: input.limit },
							lookupAuthMemberLiked(memberId),
							...this.lookupMeApplied(memberId),
							lookupMember,
							{ $unwind: '$memberData' },
							{ $project: COMPANY_PRIVATE },
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0] as Jobs;
	}

	/** A company's own jobs, for its dashboard */
	public async getCompanyJobs(memberId: ObjectId, input: CompanyJobsInquiry): Promise<Jobs> {
		const match: T = { memberId, jobStatus: input.search?.jobStatus ?? { $ne: JobStatus.DELETE } };
		return await this.paginateJobs(match, input);
	}

	public async likeTargetJob(memberId: ObjectId, likeRefId: ObjectId): Promise<Job> {
		const target = await this.jobModel
			.findOne({ _id: likeRefId, jobStatus: { $in: [JobStatus.ACTIVE, JobStatus.CLOSED] } })
			.lean()
			.exec();
		if (!target) throw new NotFoundException(Message.NO_DATA_FOUND);

		const modifier = await this.likeService.toggleLike({ memberId, likeRefId, likeGroup: LikeGroup.JOB });
		await this.jobStatsEditor({ _id: likeRefId, targetKey: 'jobLikes', modifier });

		if (modifier > 0) {
			await this.notificationService.createNotification({
				notificationType: NotificationType.LIKE,
				notificationGroup: NotificationGroup.JOB,
				notificationTitle: `Someone saved your job "${target.jobTitle}"`,
				authorId: memberId,
				receiverId: target.memberId,
				jobId: likeRefId,
			});
		}
		return await this.getJob(memberId, likeRefId);
	}

	/** Used by ApplicationService: an open job that accepts applications, or null */
	public async findOpenJob(jobId: ObjectId): Promise<Job | null> {
		const now = new Date();
		return (await this.jobModel
			.findOne({
				_id: jobId,
				jobStatus: JobStatus.ACTIVE,
				$or: [{ jobDeadline: { $exists: false } }, { jobDeadline: null }, { jobDeadline: { $gte: now } }],
			})
			.lean()
			.exec()) as Job;
	}

	/** Used by CommentService */
	public async findVisibleJob(jobId: ObjectId): Promise<Job | null> {
		return (await this.jobModel
			.findOne({ _id: jobId, jobStatus: { $in: [JobStatus.ACTIVE, JobStatus.CLOSED] } })
			.lean()
			.exec()) as Job;
	}

	/** ADMIN */

	public async getAllJobsByAdmin(input: AllJobsInquiry): Promise<Jobs> {
		const { jobStatus, locationList } = input.search;
		const match: T = {};
		if (jobStatus) match.jobStatus = jobStatus;
		if (locationList?.length) match.jobLocation = { $in: locationList };
		return await this.paginateJobs(match, input);
	}

	public async updateJobByAdmin(input: JobUpdate): Promise<Job> {
		const { _id, ...update }: T = input;
		const { jobStatus } = input;
		const current = await this.jobModel.findById(_id).lean().exec();
		if (!current) throw new NotFoundException(Message.NO_DATA_FOUND);
		this.checkSalary(input.jobSalaryMin ?? current.jobSalaryMin, input.jobSalaryMax ?? current.jobSalaryMax);

		if (jobStatus === JobStatus.CLOSED) update.closedAt = new Date();
		if (jobStatus === JobStatus.ACTIVE) update.closedAt = null; // reopened
		if (jobStatus === JobStatus.DELETE) update.deletedAt = new Date();

		const result = await this.jobModel
			.findOneAndUpdate({ _id, jobStatus: { $ne: JobStatus.DELETE } }, update, { new: true, runValidators: true })
			.exec();
		if (!result) throw new BadRequestException(Message.UPDATE_FAILED);

		if (jobStatus === JobStatus.DELETE) {
			await this.memberService.memberStatsEditor({ _id: result.memberId, targetKey: 'memberJobs', modifier: -1 });
		}
		return result;
	}

	/** Hard delete: only jobs that were soft-deleted first */
	public async removeJobByAdmin(jobId: ObjectId): Promise<Job> {
		const result = await this.jobModel.findOneAndDelete({ _id: jobId, jobStatus: JobStatus.DELETE }).exec();
		if (!result) throw new BadRequestException(Message.REMOVE_FAILED);
		return result;
	}

	/** BATCH */

	/** Closes ACTIVE jobs whose deadline has passed. Returns how many were closed. */
	public async closeExpiredJobs(now: Date = new Date()): Promise<number> {
		const result = await this.jobModel
			.updateMany(
				{ jobStatus: JobStatus.ACTIVE, jobDeadline: { $lt: now } },
				{ jobStatus: JobStatus.CLOSED, closedAt: now },
			)
			.exec();
		return result.modifiedCount;
	}

	/** jobRank = views + likes*2 + comments*2 + applications*5 (one update, done inside MongoDB) */
	public async recalculateJobRanks(): Promise<number> {
		const w = JOB_RANK_WEIGHTS;
		const result = await this.jobModel
			.updateMany({ jobStatus: JobStatus.ACTIVE }, [
				{
					$set: {
						jobRank: {
							$add: [
								{ $multiply: ['$jobViews', w.views] },
								{ $multiply: ['$jobLikes', w.likes] },
								{ $multiply: ['$jobComments', w.comments] },
								{ $multiply: ['$jobApplications', w.applications] },
							],
						},
					},
				},
			])
			.exec();
		return result.modifiedCount;
	}

	public async jobStatsEditor(input: StatisticModifier): Promise<Job> {
		const { _id, targetKey, modifier } = input;
		return await this.jobModel.findByIdAndUpdate(_id, { $inc: { [targetKey]: modifier } }, { new: true }).exec();
	}

	private async paginateJobs(match: T, input: { page: number; limit: number; sort?: string; direction?: Direction }) {
		const sort: T = { [input.sort ?? 'createdAt']: input.direction ?? Direction.DESC, _id: -1 };
		const result: T[] = await this.jobModel
			.aggregate([
				{ $match: match },
				{ $sort: sort },
				{
					$facet: {
						list: [
							{ $skip: (input.page - 1) * input.limit },
							{ $limit: input.limit },
							lookupMember,
							{ $unwind: '$memberData' },
							{ $project: COMPANY_PRIVATE },
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0] as Jobs;
	}

	/** meApplied: true when the logged-in member has an application for this job */
	private lookupMeApplied(memberId: ObjectId | null): any[] {
		if (!memberId) return [];
		return [
			{
				$lookup: {
					from: 'applications',
					let: { localJobId: '$_id' },
					pipeline: [
						{ $match: { $expr: { $and: [{ $eq: ['$jobId', '$$localJobId'] }, { $eq: ['$memberId', memberId] }] } } },
						{ $project: { _id: 1 } },
					],
					as: 'myApplications',
				},
			},
			{ $addFields: { meApplied: { $gt: [{ $size: '$myApplications' }, 0] } } },
			{ $project: { myApplications: 0 } },
		];
	}

	private checkSalary(min: number, max: number): void {
		if (min > max) throw new BadRequestException(Message.INVALID_SALARY_RANGE);
	}

	private checkDeadline(deadline?: Date): void {
		if (deadline && new Date(deadline).getTime() < Date.now()) {
			throw new BadRequestException('jobDeadline must be in the future!');
		}
	}
}
