import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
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
import { ApplicationStatus } from '../../libs/enums/application.enum';
import { MemberStatus } from '../../libs/enums/member.enum';
import { Direction, Message } from '../../libs/enums/common.enum';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';
import { lookupCompany, lookupJob, lookupMember, shapeIntoMongoObjectId } from '../../libs/config';
import { T } from '../../libs/types/common';
import { JobService } from '../job/job.service';
import { MemberService } from '../member/member.service';
import { NotificationService } from '../notification/notification.service';
import { canCompanyMove, canWithdraw, statusMessage } from './application.rules';
import { MatchProfile, compareCandidates, matchApplicant, summarizeApplicants } from './job-match';

/** Only what the comparison needs, so no private data leaves the database */
const PROFILE_FIELDS = {
	memberId: 1,
	applicationStatus: 1,
	'memberData.memberStatus': 1,
	'memberData.memberSkills': 1,
	'memberData.memberSkillLevels': 1,
	'memberData.memberExperience': 1,
	'memberData.memberKoreanLevel': 1,
	'memberData.memberNeedsVisa': 1,
};

@Injectable()
export class ApplicationService {
	constructor(
		@InjectModel('Application') private readonly applicationModel: Model<Application>,
		private readonly jobService: JobService,
		private readonly memberService: MemberService,
		private readonly notificationService: NotificationService,
	) {}

	/** A developer applies to an open job (once per job) */
	public async applyToJob(memberId: ObjectId, input: ApplicationInput): Promise<Application> {
		const jobId = shapeIntoMongoObjectId(input.jobId);
		const job = await this.jobService.findOpenJob(jobId);
		if (!job) throw new BadRequestException(Message.JOB_NOT_OPEN);
		if (String(job.memberId) === String(memberId)) throw new BadRequestException(Message.SELF_APPLICATION_DENIED);

		let result: Application;
		try {
			result = await this.applicationModel.create({ ...input, jobId, memberId, companyId: job.memberId });
		} catch (err) {
			if (err?.code === 11000) throw new BadRequestException(Message.ALREADY_APPLIED);
			throw new BadRequestException(err?.message ?? Message.CREATE_FAILED);
		}

		await this.jobService.jobStatsEditor({ _id: jobId, targetKey: 'jobApplications', modifier: 1 });
		await this.notificationService.createNotification({
			notificationType: NotificationType.APPLICATION,
			notificationGroup: NotificationGroup.APPLICATION,
			notificationTitle: `New application for "${job.jobTitle}"`,
			authorId: memberId,
			receiverId: job.memberId,
			jobId,
			applicationId: result._id,
		});
		return result;
	}

	/** How do I compare with the other applicants? Works before and after applying. */
	public async getJobMatch(memberId: ObjectId, jobId: ObjectId): Promise<JobMatch> {
		const [job, me, applications] = await Promise.all([
			this.jobService.findVisibleJob(jobId),
			this.memberService.getMyProfile(memberId),
			this.applicationModel
				.aggregate([
					{ $match: { jobId, applicationStatus: { $ne: ApplicationStatus.WITHDRAWN } } },
					lookupMember,
					{ $unwind: '$memberData' },
					{ $project: PROFILE_FIELDS },
				])
				.exec() as Promise<T[]>,
		]);
		if (!job) throw new NotFoundException(Message.NO_DATA_FOUND);

		const isMine = (a: T) => String(a.memberId) === String(memberId);
		const rivals: MatchProfile[] = applications
			.filter((a) => !isMine(a))
			.filter((a) => a.applicationStatus !== ApplicationStatus.REJECTED)
			.filter((a) => a.memberData.memberStatus === MemberStatus.ACTIVE)
			.map((a) => a.memberData);

		return {
			applicants: applications.length,
			applied: applications.some(isMine),
			...compareCandidates(job, me, rivals),
		};
	}

	/** One application: only the applicant or the company that owns the job may see it */
	public async getApplication(memberId: ObjectId, applicationId: ObjectId): Promise<Application> {
		const result: T[] = await this.applicationModel
			.aggregate([
				{ $match: { _id: applicationId, $or: [{ memberId }, { companyId: memberId }] } },
				lookupJob,
				{ $unwind: '$jobData' },
				lookupMember,
				{ $unwind: '$memberData' },
				lookupCompany,
				{ $unwind: '$companyData' },
				{
					$project: {
						'memberData.memberPassword': 0,
						'companyData.memberPassword': 0,
						'companyData.memberPhone': 0,
					},
				},
			])
			.exec();

		const application = result[0] as Application;
		if (!application) throw new NotFoundException(Message.NO_DATA_FOUND);
		if (String(application.memberId) === String(memberId)) delete application.companyNote; // private to the company
		return application;
	}

	/** The developer's own applications */
	public async getMyApplications(memberId: ObjectId, input: MyApplicationsInquiry): Promise<Applications> {
		const match: T = { memberId };
		if (input.search?.applicationStatus) match.applicationStatus = input.search.applicationStatus;

		return await this.paginate(match, input, [
			lookupJob,
			{ $unwind: '$jobData' },
			lookupCompany,
			{ $unwind: '$companyData' },
			{ $project: { companyNote: 0, 'companyData.memberPassword': 0, 'companyData.memberPhone': 0 } },
		]);
	}

	/** Applications a company received (optionally for one job / one status) */
	public async getCompanyApplications(companyId: ObjectId, input: CompanyApplicationsInquiry): Promise<Applications> {
		const match: T = { companyId };
		if (input.search?.jobId) match.jobId = shapeIntoMongoObjectId(input.search.jobId);
		if (input.search?.applicationStatus) match.applicationStatus = input.search.applicationStatus;

		const stages = [
			lookupJob,
			{ $unwind: '$jobData' },
			lookupMember,
			{ $unwind: '$memberData' },
			{ $project: { 'memberData.memberPassword': 0 } },
		];
		const result =
			input.sort === 'matchScore'
				? await this.paginateByMatch(match, input, stages)
				: await this.paginate(match, input, stages);
		for (const a of result.list) a.match = matchApplicant(a.jobData, a.memberData);
		return result;
	}

	/** Numbers for one job: how do its applicants fit the job post? */
	public async getJobApplicantStats(companyId: ObjectId, jobId: ObjectId): Promise<JobApplicantStats> {
		const job = await this.jobService.findVisibleJob(jobId);
		if (!job || String(job.memberId) !== String(companyId)) throw new NotFoundException(Message.NO_DATA_FOUND);

		const applications: T[] = await this.applicationModel
			.aggregate([
				{ $match: { jobId, applicationStatus: { $ne: ApplicationStatus.WITHDRAWN } } },
				lookupMember,
				{ $unwind: '$memberData' },
				{ $project: PROFILE_FIELDS },
			])
			.exec();
		return summarizeApplicants(
			job,
			applications.map((a) => a.memberData),
		);
	}

	/** Company moves an application along the pipeline */
	public async updateApplicationStatus(companyId: ObjectId, input: ApplicationStatusUpdate): Promise<Application> {
		const _id = shapeIntoMongoObjectId(input._id);
		const current = await this.applicationModel.findOne({ _id, companyId }).lean().exec();
		if (!current) throw new NotFoundException(Message.NO_DATA_FOUND);
		if (!canCompanyMove(current.applicationStatus, input.applicationStatus)) {
			throw new BadRequestException(Message.STATUS_CHANGE_NOT_ALLOWED);
		}

		const update: T = { applicationStatus: input.applicationStatus };
		if (input.companyNote !== undefined) update.companyNote = input.companyNote;

		// the status in the filter makes two clicks at the same time safe
		const result = await this.applicationModel
			.findOneAndUpdate({ _id, companyId, applicationStatus: current.applicationStatus }, update, { new: true })
			.exec();
		if (!result) throw new BadRequestException(Message.UPDATE_FAILED);

		const job = await this.jobService.findVisibleJob(result.jobId);
		await this.notificationService.createNotification({
			notificationType: NotificationType.APPLICATION_STATUS,
			notificationGroup: NotificationGroup.APPLICATION,
			notificationTitle: statusMessage(input.applicationStatus, job?.jobTitle ?? 'a job'),
			authorId: companyId,
			receiverId: result.memberId,
			jobId: result.jobId,
			applicationId: result._id,
		});
		return result;
	}

	/** Developer withdraws while the process is still open */
	public async withdrawApplication(memberId: ObjectId, applicationId: ObjectId): Promise<Application> {
		const current = await this.applicationModel.findOne({ _id: applicationId, memberId }).lean().exec();
		if (!current) throw new NotFoundException(Message.NO_DATA_FOUND);
		if (!canWithdraw(current.applicationStatus)) throw new BadRequestException(Message.STATUS_CHANGE_NOT_ALLOWED);

		const result = await this.applicationModel
			.findOneAndUpdate(
				{ _id: applicationId, memberId, applicationStatus: current.applicationStatus },
				{ applicationStatus: ApplicationStatus.WITHDRAWN },
				{ new: true, projection: { companyNote: 0 } },
			)
			.exec();
		if (!result) throw new BadRequestException(Message.UPDATE_FAILED);

		await this.jobService.jobStatsEditor({ _id: result.jobId, targetKey: 'jobApplications', modifier: -1 });
		return result;
	}

	/** Company dashboard: how many applications are in each status */
	public async getApplicationStats(companyId: ObjectId, jobId?: ObjectId): Promise<ApplicationStat[]> {
		const match: T = { companyId };
		if (jobId) match.jobId = jobId;

		const counts: { _id: ApplicationStatus; count: number }[] = await this.applicationModel
			.aggregate([{ $match: match }, { $group: { _id: '$applicationStatus', count: { $sum: 1 } } }])
			.exec();

		// always return every status, in pipeline order, with 0 for missing ones
		return Object.values(ApplicationStatus).map((status) => ({
			applicationStatus: status,
			count: counts.find((c) => c._id === status)?.count ?? 0,
		}));
	}

	/** Used by the company resolver guard check */
	public async assertCompanyOwnsJob(companyId: ObjectId, jobId: ObjectId): Promise<void> {
		const job = await this.jobService.findVisibleJob(jobId);
		if (!job || String(job.memberId) !== String(companyId)) throw new ForbiddenException(Message.NOT_ALLOWED_REQUEST);
	}

	/** The score is calculated here, not stored, so all matching applications are scored first and then one page is loaded */
	private async paginateByMatch(
		match: T,
		input: { page: number; limit: number; direction?: Direction },
		listStages: any[],
	): Promise<Applications> {
		const all: T[] = await this.applicationModel
			.aggregate([
				{ $match: match },
				{ $sort: { createdAt: -1, _id: -1 } },
				lookupJob,
				{ $unwind: '$jobData' },
				lookupMember,
				{ $unwind: '$memberData' },
				{
					$project: {
						...PROFILE_FIELDS,
						'jobData.jobSkills': 1,
						'jobData.jobExperienceMin': 1,
						'jobData.jobKoreanLevel': 1,
						'jobData.jobVisaSponsor': 1,
					},
				},
			])
			.exec();

		const direction = input.direction === Direction.ASC ? 1 : -1;
		const ids = all
			.map((a) => ({ _id: a._id, score: matchApplicant(a.jobData, a.memberData).score }))
			.sort((a, b) => (a.score - b.score) * direction) // equal scores stay newest first
			.slice((input.page - 1) * input.limit, input.page * input.limit)
			.map((a) => String(a._id));

		const page: Application[] = ids.length
			? await this.applicationModel
					.aggregate([{ $match: { _id: { $in: ids.map(shapeIntoMongoObjectId) } } }, ...listStages])
					.exec()
			: [];
		page.sort((a, b) => ids.indexOf(String(a._id)) - ids.indexOf(String(b._id)));
		return { list: page, metaCounter: all.length ? [{ total: all.length }] : [] };
	}

	private async paginate(
		match: T,
		input: { page: number; limit: number; sort?: string; direction?: Direction },
		listStages: any[],
	): Promise<Applications> {
		const sort: T = { [input.sort ?? 'createdAt']: input.direction ?? Direction.DESC, _id: -1 };
		const result: T[] = await this.applicationModel
			.aggregate([
				{ $match: match },
				{ $sort: sort },
				{
					$facet: {
						list: [{ $skip: (input.page - 1) * input.limit }, { $limit: input.limit }, ...listStages],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0] as Applications;
	}
}
