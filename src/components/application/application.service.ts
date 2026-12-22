import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { ObjectId } from 'mongoose';
import { Application, Applications, ApplicationStat } from '../../libs/dto/application/application';
import {
	ApplicationInput,
	ApplicationStatusUpdate,
	CompanyApplicationsInquiry,
	MyApplicationsInquiry,
} from '../../libs/dto/application/application.input';
import { ApplicationStatus } from '../../libs/enums/application.enum';
import { Direction, Message } from '../../libs/enums/common.enum';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';
import { lookupCompany, lookupJob, lookupMember, shapeIntoMongoObjectId } from '../../libs/config';
import { T } from '../../libs/types/common';
import { JobService } from '../job/job.service';
import { NotificationService } from '../notification/notification.service';
import { canCompanyMove, canWithdraw, statusMessage } from './application.rules';

@Injectable()
export class ApplicationService {
	constructor(
		@InjectModel('Application') private readonly applicationModel: Model<Application>,
		private readonly jobService: JobService,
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

		return await this.paginate(match, input, [
			lookupJob,
			{ $unwind: '$jobData' },
			lookupMember,
			{ $unwind: '$memberData' },
			{ $project: { 'memberData.memberPassword': 0 } },
		]);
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
