import { Schema } from 'mongoose';
import { ApplicationStatus } from '../libs/enums/application.enum';

const ApplicationSchema = new Schema(
	{
		applicationStatus: { type: String, enum: ApplicationStatus, default: ApplicationStatus.SUBMITTED },
		coverLetter: { type: String, required: true },
		resumeUrl: { type: String },
		companyNote: { type: String }, // private note, visible only to the company

		jobId: { type: Schema.Types.ObjectId, required: true, ref: 'Job' },
		memberId: { type: Schema.Types.ObjectId, required: true, ref: 'Member' }, // the applicant (DEVELOPER)
		companyId: { type: Schema.Types.ObjectId, required: true, ref: 'Member' }, // owner of the job
	},
	{ timestamps: true, collection: 'applications' },
);

ApplicationSchema.index({ jobId: 1, memberId: 1 }, { unique: true }); // one application per job
ApplicationSchema.index({ companyId: 1, applicationStatus: 1, createdAt: -1 });

export default ApplicationSchema;
