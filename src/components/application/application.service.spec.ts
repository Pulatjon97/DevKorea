import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { ObjectId } from 'bson';
import { ApplicationService } from './application.service';
import { JobService } from '../job/job.service';
import { MemberService } from '../member/member.service';
import { NotificationService } from '../notification/notification.service';
import { ApplicationStatus } from '../../libs/enums/application.enum';
import { Message } from '../../libs/enums/common.enum';
import { MemberStatus } from '../../libs/enums/member.enum';
import { TechStack } from '../../libs/enums/skill.enum';

const lean = (value: unknown) => ({ lean: () => ({ exec: jest.fn().mockResolvedValue(value) }) });
const exec = (value: unknown) => ({ exec: jest.fn().mockResolvedValue(value) });

describe('ApplicationService', () => {
	let service: ApplicationService;
	const applicationModel = { create: jest.fn(), findOne: jest.fn(), findOneAndUpdate: jest.fn(), aggregate: jest.fn() };
	const jobService = { findOpenJob: jest.fn(), findVisibleJob: jest.fn(), jobStatsEditor: jest.fn() };
	const memberService = { getMyProfile: jest.fn() };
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
				{ provide: MemberService, useValue: memberService },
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

	describe('getJobMatch', () => {
		const needs = { ...job, jobSkills: [TechStack.NESTJS, TechStack.MONGODB], jobExperienceMin: 2 };
		const me = { memberSkills: [TechStack.NESTJS], memberExperience: 2 };
		const strong = { memberStatus: MemberStatus.ACTIVE, memberSkills: needs.jobSkills, memberExperience: 4 };
		const application = (applicationStatus: ApplicationStatus, memberData: object, memberId: any = new ObjectId()) => ({
			memberId,
			applicationStatus,
			memberData,
		});

		beforeEach(() => {
			jobService.findVisibleJob.mockResolvedValue(needs);
			memberService.getMyProfile.mockResolvedValue(me);
		});

		it('counts everyone, but compares only with active people still in the running', async () => {
			applicationModel.aggregate.mockReturnValue(
				exec([
					application(ApplicationStatus.REVIEWING, strong),
					application(ApplicationStatus.REJECTED, strong),
					application(ApplicationStatus.SUBMITTED, { ...strong, memberStatus: MemberStatus.BLOCK }),
				]),
			);
			const result = await service.getJobMatch(developerId, jobId as any);
			expect(result).toMatchObject({ applicants: 3, applied: false, rank: 2, candidates: 2 });
		});

		it('does not compare me with my own application', async () => {
			applicationModel.aggregate.mockReturnValue(
				exec([application(ApplicationStatus.SUBMITTED, { ...me, memberStatus: MemberStatus.ACTIVE }, developerId)]),
			);
			const result = await service.getJobMatch(developerId, jobId as any);
			expect(result).toMatchObject({ applicants: 1, applied: true, rank: 1, candidates: 1 });
		});

		it('rejects a missing job', async () => {
			jobService.findVisibleJob.mockResolvedValue(null);
			applicationModel.aggregate.mockReturnValue(exec([]));
			await expect(service.getJobMatch(developerId, jobId as any)).rejects.toThrow(Message.NO_DATA_FOUND);
		});
	});

	describe('company statistics', () => {
		const needs = { ...job, jobSkills: [TechStack.NESTJS, TechStack.MONGODB] };
		const row = (memberSkills: TechStack[]) => ({ _id: new ObjectId(), jobData: needs, memberData: { memberSkills } });

		it('sorts all applicants by match before cutting the page', async () => {
			const weak = row([]);
			const best = row(needs.jobSkills);
			const middle = row([TechStack.NESTJS]);
			applicationModel.aggregate
				.mockReturnValueOnce(exec([weak, best, middle]))
				.mockReturnValueOnce(exec([{ ...middle }, { ...best }])); // the database returns them in any order

			const result = await service.getCompanyApplications(companyId, {
				page: 1,
				limit: 2,
				sort: 'matchScore',
				search: {},
			});
			expect(result.list.map((a) => String(a._id))).toEqual([String(best._id), String(middle._id)]);
			expect(result.list.map((a) => a.match.skillScore)).toEqual([100, 50]);
			expect(result.metaCounter[0].total).toBe(3);
		});

		it("does not show another company's statistics", async () => {
			jobService.findVisibleJob.mockResolvedValue(needs);
			await expect(service.getJobApplicantStats(developerId, jobId as any)).rejects.toThrow(Message.NO_DATA_FOUND);
			expect(applicationModel.aggregate).not.toHaveBeenCalled();
		});

		it('summarizes the applicants of my job', async () => {
			jobService.findVisibleJob.mockResolvedValue(needs);
			applicationModel.aggregate.mockReturnValue(exec([row(needs.jobSkills), row([TechStack.NESTJS])]));
			const result = await service.getJobApplicantStats(companyId, jobId as any);
			expect(result).toMatchObject({ applicants: 2, averageSkillScore: 75, withAllSkills: 1 });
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
