import { Schema } from 'mongoose';
import { JobCategory, JobLevel, JobLocation, JobStatus, JobType, WorkMode } from '../libs/enums/job.enum';
import { KoreanLevel } from '../libs/enums/member.enum';
import { TechStack } from '../libs/enums/skill.enum';

const JobSchema = new Schema(
	{
		jobStatus: { type: String, enum: JobStatus, default: JobStatus.ACTIVE },
		jobType: { type: String, enum: JobType, required: true },
		jobCategory: { type: String, enum: JobCategory, required: true },
		jobLevel: { type: String, enum: JobLevel, required: true },
		jobLocation: { type: String, enum: JobLocation, required: true },
		jobWorkMode: { type: String, enum: WorkMode, default: WorkMode.ONSITE },

		jobTitle: { type: String, required: true },
		jobDesc: { type: String, required: true },
		jobAddress: { type: String },
		jobSkills: { type: [String], enum: TechStack, required: true },
		jobBenefits: { type: [String], default: [] },

		/** Annual salary in million KRW, e.g. 45 = ₩45,000,000 */
		jobSalaryMin: { type: Number, required: true },
		jobSalaryMax: { type: Number, required: true },

		jobExperienceMin: { type: Number, default: 0 }, // years
		jobKoreanLevel: { type: String, enum: KoreanLevel, default: KoreanLevel.NONE },
		jobVisaSponsor: { type: Boolean, default: false }, // sponsors E-7 visas
		jobDeadline: { type: Date },

		jobViews: { type: Number, default: 0 },
		jobLikes: { type: Number, default: 0 },
		jobComments: { type: Number, default: 0 },
		jobApplications: { type: Number, default: 0 },
		jobRank: { type: Number, default: 0 },

		memberId: { type: Schema.Types.ObjectId, required: true, ref: 'Member' }, // the COMPANY

		closedAt: { type: Date },
		deletedAt: { type: Date },
	},
	{ timestamps: true, collection: 'jobs' },
);

JobSchema.index({ jobStatus: 1, jobCategory: 1, jobLocation: 1, createdAt: -1 });
JobSchema.index({ jobStatus: 1, jobSkills: 1 });
JobSchema.index({ memberId: 1, jobStatus: 1 });
JobSchema.index({ jobStatus: 1, jobDeadline: 1 });

export default JobSchema;
