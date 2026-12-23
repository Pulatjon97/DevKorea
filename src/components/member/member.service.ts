import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { ObjectId } from 'mongoose';
import { Member, Members } from '../../libs/dto/member/member';
import {
	CompaniesInquiry,
	DevelopersInquiry,
	LoginInput,
	MemberInput,
	MembersInquiry,
} from '../../libs/dto/member/member.input';
import { MemberUpdate, MemberUpdateByAdmin } from '../../libs/dto/member/member.update';
import { Direction, Message } from '../../libs/enums/common.enum';
import { MemberStatus, MemberType } from '../../libs/enums/member.enum';
import { ViewGroup } from '../../libs/enums/view.enum';
import { LikeGroup } from '../../libs/enums/like.enum';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';
import {
	MEMBER_RANK_WEIGHTS,
	escapeRegex,
	lookupAuthMemberFollowed,
	lookupAuthMemberLiked,
	freezeEnd,
} from '../../libs/config';
import { StatisticModifier, T } from '../../libs/types/common';
import { AuthService } from '../auth/auth.service';
import { ViewService } from '../view/view.service';
import { LikeService } from '../like/like.service';
import { NotificationService } from '../notification/notification.service';

/** Never send these fields to other members */
const PRIVATE_FIELDS = { memberPassword: 0, memberPhone: 0 };

@Injectable()
export class MemberService {
	constructor(
		@InjectModel('Member') private readonly memberModel: Model<Member>,
		private readonly authService: AuthService,
		private readonly viewService: ViewService,
		private readonly likeService: LikeService,
		private readonly notificationService: NotificationService,
	) {}

	public async signup(input: MemberInput): Promise<Member> {
		if (input.memberType === MemberType.COMPANY && !input.companyName) {
			throw new BadRequestException('companyName is required for company accounts!');
		}
		if (input.memberType !== MemberType.COMPANY) delete input.companyName;

		input.memberPassword = await this.authService.hashPassword(input.memberPassword);

		try {
			const created = await this.memberModel.create(input);
			const member = created.toObject() as Member;
			delete member.memberPassword;
			member.accessToken = await this.authService.createToken(member);
			return member;
		} catch (err) {
			if (err?.code === 11000) throw new BadRequestException(Message.USED_MEMBER_NICK_OR_PHONE);
			throw new BadRequestException(err?.message ?? Message.CREATE_FAILED);
		}
	}

	public async login(input: LoginInput): Promise<Member> {
		const { memberNick, memberPassword } = input;
		const response = await this.memberModel
			.findOne({ memberNick, memberStatus: { $ne: MemberStatus.DELETE } })
			.select('+memberPassword')
			.lean()
			.exec();

		if (!response) throw new NotFoundException(Message.NO_MEMBER_NICK);
		await this.authService.checkMemberStatus(response as Member);

		const isMatch = await this.authService.comparePassword(memberPassword, response.memberPassword);
		if (!isMatch) throw new UnauthorizedException(Message.WRONG_PASSWORD);

		const member = response as Member;
		delete member.memberPassword;
		member.accessToken = await this.authService.createToken(member);
		return member;
	}

	/** The logged-in member's own full profile (includes the phone number) */
	public async getMyProfile(memberId: ObjectId): Promise<Member> {
		const member = await this.memberModel.findOne({ _id: memberId, memberStatus: MemberStatus.ACTIVE }).lean().exec();
		if (!member) throw new NotFoundException(Message.NO_DATA_FOUND);
		return member as Member;
	}

	public async updateMember(memberId: ObjectId, input: MemberUpdate): Promise<Member> {
		try {
			const result = await this.memberModel
				.findOneAndUpdate({ _id: memberId, memberStatus: MemberStatus.ACTIVE }, input, {
					new: true,
					runValidators: true,
				})
				.lean()
				.exec();
			if (!result) throw new BadRequestException(Message.UPDATE_FAILED);

			const member = result as Member;
			member.accessToken = await this.authService.createToken(member); // nick may have changed
			return member;
		} catch (err) {
			if (err?.code === 11000) throw new BadRequestException(Message.USED_MEMBER_NICK_OR_PHONE);
			throw err;
		}
	}

	/** Public profile. A logged-in visitor adds one view (once per member) and gets meLiked / meFollowed. */
	public async getMember(memberId: ObjectId | null, targetId: ObjectId): Promise<Member> {
		const exists = await this.memberModel.exists({ _id: targetId, memberStatus: MemberStatus.ACTIVE }).exec();
		if (!exists) throw new NotFoundException(Message.NO_DATA_FOUND);

		if (memberId && String(memberId) !== String(targetId)) {
			const newView = await this.viewService.recordView({ memberId, viewRefId: targetId, viewGroup: ViewGroup.MEMBER });
			if (newView) await this.memberStatsEditor({ _id: targetId, targetKey: 'memberViews', modifier: 1 });
		}

		const result: T[] = await this.memberModel
			.aggregate([
				{ $match: { _id: targetId } },
				lookupAuthMemberLiked(memberId),
				lookupAuthMemberFollowed({ followerId: memberId, followingId: '$_id' }),
				{ $project: PRIVATE_FIELDS },
			])
			.exec();
		return result[0] as Member;
	}

	/** Talent search: open developers for companies (and anyone) */
	public async getDevelopers(memberId: ObjectId | null, input: DevelopersInquiry): Promise<Members> {
		const { text, skillList, locationList, koreanLevelList, experienceMin, openToWork } = input.search;
		const match: T = { memberType: MemberType.DEVELOPER, memberStatus: MemberStatus.ACTIVE };

		if (text) {
			const regex = new RegExp(escapeRegex(text), 'i');
			match.$or = [{ memberNick: regex }, { memberFullName: regex }, { memberTitle: regex }];
		}
		if (skillList?.length) match.memberSkills = { $in: skillList };
		if (locationList?.length) match.memberLocation = { $in: locationList };
		if (koreanLevelList?.length) match.memberKoreanLevel = { $in: koreanLevelList };
		if (experienceMin !== undefined && experienceMin !== null) match.memberExperience = { $gte: experienceMin };
		if (openToWork !== undefined && openToWork !== null) match.memberOpenToWork = openToWork;

		return await this.paginateMembers(memberId, match, input);
	}

	/** Companies directory */
	public async getCompanies(memberId: ObjectId | null, input: CompaniesInquiry): Promise<Members> {
		const { text, locationList, sizeList } = input.search;
		const match: T = { memberType: MemberType.COMPANY, memberStatus: MemberStatus.ACTIVE };

		if (text) {
			const regex = new RegExp(escapeRegex(text), 'i');
			match.$or = [{ companyName: regex }, { memberNick: regex }, { companyIndustry: regex }];
		}
		if (locationList?.length) match.memberLocation = { $in: locationList };
		if (sizeList?.length) match.companySize = { $in: sizeList };

		return await this.paginateMembers(memberId, match, input);
	}

	public async likeTargetMember(memberId: ObjectId, likeRefId: ObjectId): Promise<Member> {
		if (String(memberId) === String(likeRefId)) throw new BadRequestException(Message.NOT_ALLOWED_REQUEST);
		const target = await this.memberModel.findOne({ _id: likeRefId, memberStatus: MemberStatus.ACTIVE }).lean().exec();
		if (!target) throw new NotFoundException(Message.NO_DATA_FOUND);

		const modifier = await this.likeService.toggleLike({ memberId, likeRefId, likeGroup: LikeGroup.MEMBER });
		const result = await this.memberStatsEditor({ _id: likeRefId, targetKey: 'memberLikes', modifier });

		if (modifier > 0) {
			await this.notificationService.createNotification({
				notificationType: NotificationType.LIKE,
				notificationGroup: NotificationGroup.MEMBER,
				notificationTitle: 'Someone liked your profile',
				authorId: memberId,
				receiverId: likeRefId,
			});
		}
		return await this.getMember(memberId, result._id);
	}

	/** ADMIN */

	public async getAllMembersByAdmin(input: MembersInquiry): Promise<Members> {
		const { memberStatus, memberType, text } = input.search;
		const match: T = {};
		if (memberStatus) match.memberStatus = memberStatus;
		if (memberType) match.memberType = memberType;
		if (text) match.memberNick = { $regex: new RegExp(escapeRegex(text), 'i') };

		return await this.paginateMembers(null, match, input, { memberPassword: 0 });
	}

	public async updateMemberByAdmin(adminId: ObjectId, input: MemberUpdateByAdmin): Promise<Member> {
		const { _id, freezePeriod, ...profile } = input;
		const update: T = profile;
		// an admin can never freeze, block or delete themselves, so the site always keeps its admin
		if (String(adminId) === String(_id) && input.memberStatus) {
			throw new BadRequestException(Message.NOT_ALLOWED_REQUEST);
		}
		if (input.memberStatus) update.memberFrozenUntil = null;
		if (input.memberStatus === MemberStatus.FREEZE) {
			if (!freezePeriod) throw new BadRequestException(Message.FREEZE_PERIOD_REQUIRED);
			update.memberFrozenUntil = freezeEnd(freezePeriod);
		}
		if (input.memberStatus === MemberStatus.DELETE) update.deletedAt = new Date();

		try {
			const result = await this.memberModel
				.findByIdAndUpdate(_id, update, { new: true, runValidators: true })
				.lean()
				.exec();
			if (!result) throw new BadRequestException(Message.UPDATE_FAILED);
			return result as Member;
		} catch (err) {
			if (err?.code === 11000) throw new BadRequestException(Message.USED_MEMBER_NICK_OR_PHONE);
			throw err;
		}
	}

	/** BATCH: members whose freeze is over become active again. Returns how many. */
	public async liftExpiredFreezes(now: Date = new Date()): Promise<number> {
		const result = await this.memberModel
			.updateMany(
				{ memberStatus: MemberStatus.FREEZE, memberFrozenUntil: { $lte: now } },
				{ memberStatus: MemberStatus.ACTIVE, memberFrozenUntil: null },
			)
			.exec();
		return result.modifiedCount;
	}

	/** Frozen, blocked and deleted members, so other services can hide what they posted */
	public async getHiddenMemberIds(): Promise<ObjectId[]> {
		return (await this.memberModel
			.distinct('_id', { memberStatus: { $ne: MemberStatus.ACTIVE } })
			.exec()) as unknown as ObjectId[];
	}

	/** BATCH: memberRank = views + likes*2 + followers*3 + articles*2 + jobs*3 */
	public async recalculateMemberRanks(): Promise<number> {
		const w = MEMBER_RANK_WEIGHTS;
		const result = await this.memberModel
			.updateMany({ memberStatus: MemberStatus.ACTIVE, memberType: { $ne: MemberType.ADMIN } }, [
				{
					$set: {
						memberRank: {
							$add: [
								{ $multiply: ['$memberViews', w.views] },
								{ $multiply: ['$memberLikes', w.likes] },
								{ $multiply: ['$memberFollowers', w.followers] },
								{ $multiply: ['$memberArticles', w.articles] },
								{ $multiply: ['$memberJobs', w.jobs] },
							],
						},
					},
				},
			])
			.exec();
		return result.modifiedCount;
	}

	/** Shared helper: $inc one counter of a member */
	public async memberStatsEditor(input: StatisticModifier): Promise<Member> {
		const { _id, targetKey, modifier } = input;
		return await this.memberModel
			.findByIdAndUpdate(_id, { $inc: { [targetKey]: modifier } }, { new: true })
			.lean()
			.exec();
	}

	private async paginateMembers(
		memberId: ObjectId | null,
		match: T,
		input: { page: number; limit: number; sort?: string; direction?: Direction },
		projection: T = PRIVATE_FIELDS,
	): Promise<Members> {
		const sort: T = { [input.sort ?? 'createdAt']: input.direction ?? Direction.DESC, _id: -1 };

		const result: T[] = await this.memberModel
			.aggregate([
				{ $match: match },
				{ $sort: sort },
				{
					$facet: {
						list: [
							{ $skip: (input.page - 1) * input.limit },
							{ $limit: input.limit },
							lookupAuthMemberLiked(memberId),
							{ $project: projection },
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0] as Members;
	}
}
