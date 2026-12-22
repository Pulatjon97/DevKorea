import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { ObjectId } from 'mongoose';
import { Follower, Followers, Following, Followings } from '../../libs/dto/follow/follow';
import { FollowInquiry } from '../../libs/dto/follow/follow.input';
import { Direction, Message } from '../../libs/enums/common.enum';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';
import {
	lookupAuthMemberFollowed,
	lookupAuthMemberLiked,
	lookupFollowerData,
	lookupFollowingData,
	shapeIntoMongoObjectId,
} from '../../libs/config';
import { T } from '../../libs/types/common';
import { MemberService } from '../member/member.service';
import { NotificationService } from '../notification/notification.service';

@Injectable()
export class FollowService {
	constructor(
		@InjectModel('Follow') private readonly followModel: Model<Follower | Following>,
		private readonly memberService: MemberService,
		private readonly notificationService: NotificationService,
	) {}

	public async subscribe(followerId: ObjectId, followingId: ObjectId): Promise<Follower> {
		if (String(followerId) === String(followingId)) throw new BadRequestException(Message.SELF_SUBSCRIPTION_DENIED);
		await this.memberService.getMember(null, followingId); // throws if the member does not exist

		let result: Follower;
		try {
			result = (await this.followModel.create({ followingId, followerId })) as Follower;
		} catch (err) {
			if (err?.code === 11000) throw new BadRequestException('You already follow this member!');
			throw new BadRequestException(Message.CREATE_FAILED);
		}

		await this.memberService.memberStatsEditor({ _id: followerId, targetKey: 'memberFollowings', modifier: 1 });
		await this.memberService.memberStatsEditor({ _id: followingId, targetKey: 'memberFollowers', modifier: 1 });
		await this.notificationService.createNotification({
			notificationType: NotificationType.FOLLOW,
			notificationGroup: NotificationGroup.MEMBER,
			notificationTitle: 'You have a new follower',
			authorId: followerId,
			receiverId: followingId,
		});
		return result;
	}

	public async unsubscribe(followerId: ObjectId, followingId: ObjectId): Promise<Follower> {
		const result = (await this.followModel.findOneAndDelete({ followingId, followerId }).exec()) as Follower;
		if (!result) throw new BadRequestException(Message.NO_DATA_FOUND);

		await this.memberService.memberStatsEditor({ _id: followerId, targetKey: 'memberFollowings', modifier: -1 });
		await this.memberService.memberStatsEditor({ _id: followingId, targetKey: 'memberFollowers', modifier: -1 });
		return result;
	}

	/** Who does this member follow? */
	public async getMemberFollowings(memberId: ObjectId | null, input: FollowInquiry): Promise<Followings> {
		if (!input.search?.followerId) throw new BadRequestException('search.followerId is required');
		const match: T = { followerId: shapeIntoMongoObjectId(input.search.followerId) };

		return (await this.paginate(match, input, [
			lookupAuthMemberLiked(memberId, '$followingId'),
			lookupAuthMemberFollowed({ followerId: memberId, followingId: '$followingId' }),
			lookupFollowingData,
			{ $unwind: '$followingData' },
			{ $project: { 'followingData.memberPassword': 0, 'followingData.memberPhone': 0 } },
		])) as Followings;
	}

	/** Who follows this member? */
	public async getMemberFollowers(memberId: ObjectId | null, input: FollowInquiry): Promise<Followers> {
		if (!input.search?.followingId) throw new BadRequestException('search.followingId is required');
		const match: T = { followingId: shapeIntoMongoObjectId(input.search.followingId) };

		return (await this.paginate(match, input, [
			lookupAuthMemberLiked(memberId, '$followerId'),
			lookupAuthMemberFollowed({ followerId: memberId, followingId: '$followerId' }),
			lookupFollowerData,
			{ $unwind: '$followerData' },
			{ $project: { 'followerData.memberPassword': 0, 'followerData.memberPhone': 0 } },
		])) as Followers;
	}

	private async paginate(match: T, input: FollowInquiry, listStages: any[]): Promise<T> {
		const result: T[] = await this.followModel
			.aggregate([
				{ $match: match },
				{ $sort: { createdAt: input.direction ?? Direction.DESC } },
				{
					$facet: {
						list: [{ $skip: (input.page - 1) * input.limit }, { $limit: input.limit }, ...listStages],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0];
	}
}
