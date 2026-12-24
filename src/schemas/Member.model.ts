import { Schema } from 'mongoose';
import { CompanySize, KoreanLevel, MemberAuthType, MemberStatus, MemberType } from '../libs/enums/member.enum';
import { JobLocation } from '../libs/enums/job.enum';
import { TechStack } from '../libs/enums/skill.enum';

const MemberSchema = new Schema(
	{
		memberType: { type: String, enum: MemberType, default: MemberType.DEVELOPER },
		memberStatus: { type: String, enum: MemberStatus, default: MemberStatus.ACTIVE },
		memberFrozenUntil: { type: Date }, // only set while memberStatus is FREEZE
		memberAuthType: { type: String, enum: MemberAuthType, default: MemberAuthType.PHONE },

		memberPhone: { type: String, index: { unique: true, sparse: true }, required: true },
		memberNick: { type: String, index: { unique: true, sparse: true }, required: true },
		memberPassword: { type: String, select: false, required: true },
		memberEmail: { type: String },
		memberFullName: { type: String },
		memberImage: { type: String, default: '' },
		memberDesc: { type: String },
		memberLocation: { type: String, enum: JobLocation },

		/** DEVELOPER profile */
		memberTitle: { type: String }, // e.g. "Backend Developer"
		memberSkills: { type: [String], enum: TechStack, default: [] },
		/** How well they know each skill, 1-100%. A skill without a level counts as 100%. */
		memberSkillLevels: {
			type: [{ _id: false, skill: { type: String, enum: TechStack }, level: { type: Number, min: 1, max: 100 } }],
			default: [],
		},
		memberExperience: { type: Number, default: 0 }, // years
		memberKoreanLevel: { type: String, enum: KoreanLevel, default: KoreanLevel.NONE },
		memberOpenToWork: { type: Boolean, default: false },
		memberNeedsVisa: { type: Boolean, default: false }, // needs E-7 (or similar) sponsorship
		memberGithub: { type: String },
		memberPortfolio: { type: String },

		/** COMPANY profile */
		companyName: { type: String },
		companySize: { type: String, enum: CompanySize },
		companyWebsite: { type: String },
		companyIndustry: { type: String },

		/** Counters (kept in sync with $inc) */
		memberJobs: { type: Number, default: 0 },
		memberArticles: { type: Number, default: 0 },
		memberFollowers: { type: Number, default: 0 },
		memberFollowings: { type: Number, default: 0 },
		memberPoints: { type: Number, default: 0 },
		memberLikes: { type: Number, default: 0 },
		memberViews: { type: Number, default: 0 },
		memberComments: { type: Number, default: 0 },
		memberRank: { type: Number, default: 0 },
		memberWarnings: { type: Number, default: 0 },
		memberBlocks: { type: Number, default: 0 },

		deletedAt: { type: Date },
	},
	{ timestamps: true, collection: 'members' },
);

MemberSchema.index({ memberType: 1, memberStatus: 1, memberRank: -1 });

export default MemberSchema;
