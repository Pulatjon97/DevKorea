import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ObjectId } from 'bson';
import { ApplicationService } from './application.service';
import { JobService } from '../job/job.service';
import { NotificationService } from '../notification/notification.service';
import { ApplicationStatus } from '../../libs/enums/application.enum';
import { Message } from '../../libs/enums/common.enum';

const lean = (value: unknown) => ({ lean: () => ({ exec: jest.fn().mockResolvedValue(value) }) });
const exec = (value: unknown) => ({ exec: jest.fn().mockResolvedValue(value) });

describe('ApplicationService', () => {
	let service: ApplicationService;
	const applicationModel = { create: jest.fn(), findOne: jest.fn(), findOneAndUpdate: jest.fn() };
	const jobService = { findOpenJob: jest.fn(), findVisibleJob: jest.fn(), jobStatsEditor: jest.fn() };
	const notificationService = { createNotification: jest.fn() };

	const developerId = new ObjectId() as any;
	const companyId = new ObjectId() as any;
	const jobId = new ObjectId();
	const job = { _id: jobId, memberId: companyId, jobTitle: 'Backend Engineer' };
	const input = { jobId: String(jobId) as any, coverLetter: 'I would love to join your backend team in Seoul.' };

	beforeEach(async () => {
		jest.resetAllMocks();
		const moduleRef = await Test.createTestingModule({
			providers: [
				ApplicationService,
				{ provide: getModelToken('Application'), useValue: applicationModel },
				{ provide: JobService, useValue: jobService },
				{ provide: NotificationService, useValue: notificationService },
			],
		}).compile();
		service = moduleRef.get(ApplicationService);
	});

	describe('applyToJob', () => {
		it('creates the application, counts it and notifies the company', async () => {
			jobService.findOpenJob.mockResolvedValue(job);
			applicationModel.create.mockResolvedValue({
				_id: new ObjectId(),
				applicationStatus: ApplicationStatus.SUBMITTED,
			});

			await service.applyToJob(developerId, input);

			expect(applicationModel.create).toHaveBeenCalledWith(
				expect.objectContaining({ memberId: developerId, companyId, jobId }),
			);
			expect(jobService.jobStatsEditor).toHaveBeenCalledWith({ _id: jobId, targetKey: 'jobApplications', modifier: 1 });
			expect(notificationService.createNotification).toHaveBeenCalledWith(
				expect.objectContaining({ receiverId: companyId, authorId: developerId }),
			);
		});

		it('rejects closed or missing jobs', async () => {
			jobService.findOpenJob.mockResolvedValue(null);
			await expect(service.applyToJob(developerId, input)).rejects.toThrow(Message.JOB_NOT_OPEN);
		});

		it('rejects applying to your own job', async () => {
			jobService.findOpenJob.mockResolvedValue({ ...job, memberId: developerId });
			await expect(service.applyToJob(developerId, input)).rejects.toThrow(Message.SELF_APPLICATION_DENIED);
		});

		it('rejects a second application to the same job', async () => {
			jobService.findOpenJob.mockResolvedValue(job);
			applicationModel.create.mockRejectedValue({ code: 11000 });
			await expect(service.applyToJob(developerId, input)).rejects.toThrow(Message.ALREADY_APPLIED);
			expect(jobService.jobStatsEditor).not.toHaveBeenCalled();
		});
	});

	describe('updateApplicationStatus', () => {
		const applicationId = new ObjectId();

		it('moves SUBMITTED -> REVIEWING and notifies the developer', async () => {
			applicationModel.findOne.mockReturnValue(
				lean({ _id: applicationId, applicationStatus: ApplicationStatus.SUBMITTED }),
			);
			applicationModel.findOneAndUpdate.mockReturnValue(
				exec({ _id: applicationId, memberId: developerId, jobId, applicationStatus: ApplicationStatus.REVIEWING }),
			);
			jobService.findVisibleJob.mockResolvedValue(job);

			const result = await service.updateApplicationStatus(companyId, {
				_id: String(applicationId) as any,
				applicationStatus: ApplicationStatus.REVIEWING,
			});

			expect(result.applicationStatus).toBe(ApplicationStatus.REVIEWING);
			// the old status is part of the filter, so two parallel updates cannot both win
			expect(applicationModel.findOneAndUpdate.mock.calls[0][0]).toEqual(
				expect.objectContaining({ applicationStatus: ApplicationStatus.SUBMITTED }),
			);
			expect(notificationService.createNotification).toHaveBeenCalledWith(
				expect.objectContaining({ receiverId: developerId }),
			);
		});

		it('refuses to skip steps', async () => {
			applicationModel.findOne.mockReturnValue(
				lean({ _id: applicationId, applicationStatus: ApplicationStatus.SUBMITTED }),
			);
			await expect(
				service.updateApplicationStatus(companyId, {
					_id: String(applicationId) as any,
					applicationStatus: ApplicationStatus.HIRED,
				}),
			).rejects.toThrow(Message.STATUS_CHANGE_NOT_ALLOWED);
			expect(applicationModel.findOneAndUpdate).not.toHaveBeenCalled();
		});
	});

	describe('withdrawApplication', () => {
		it('withdraws an open application and lowers the job counter', async () => {
			const applicationId = new ObjectId() as any;
			applicationModel.findOne.mockReturnValue(lean({ applicationStatus: ApplicationStatus.INTERVIEW }));
			applicationModel.findOneAndUpdate.mockReturnValue(
				exec({ jobId, applicationStatus: ApplicationStatus.WITHDRAWN }),
			);

			await service.withdrawApplication(developerId, applicationId);
			expect(jobService.jobStatsEditor).toHaveBeenCalledWith({
				_id: jobId,
				targetKey: 'jobApplications',
				modifier: -1,
			});
		});

		it('cannot withdraw after being hired', async () => {
			applicationModel.findOne.mockReturnValue(lean({ applicationStatus: ApplicationStatus.HIRED }));
			await expect(service.withdrawApplication(developerId, new ObjectId() as any)).rejects.toThrow(
				Message.STATUS_CHANGE_NOT_ALLOWED,
			);
		});
	});
});
