import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { ObjectId } from 'mongoose';
import { Like } from '../../libs/dto/like/like';
import { LikeInput } from '../../libs/dto/like/like.input';
import { MeLiked, OrdinaryInquiry } from '../../libs/dto/common';
import { Jobs } from '../../libs/dto/job/job';
import { LikeGroup } from '../../libs/enums/like.enum';
import { JobStatus } from '../../libs/enums/job.enum';
import { Message } from '../../libs/enums/common.enum';
import { BadRequestException } from '@nestjs/common';
import { lookupAuthMemberLiked } from '../../libs/config';
import { T } from '../../libs/types/common';

@Injectable()
export class LikeService {
	constructor(@InjectModel('Like') private readonly likeModel: Model<Like>) {}

	/**
	 * Like if not liked yet, unlike if already liked.
	 * Returns +1 or -1 so the caller can update the counter.
	 */
	public async toggleLike(input: LikeInput): Promise<number> {
		const removed = await this.likeModel
			.findOneAndDelete({ memberId: input.memberId, likeRefId: input.likeRefId })
			.exec();
		if (removed) return -1;

		try {
			await this.likeModel.create(input);
			return 1;
		} catch (err) {
			// two clicks at the same time: the unique index already holds a like
			if (err?.code === 11000) return 0;
			throw new BadRequestException(Message.CREATE_FAILED);
		}
	}

	public async checkLikeExistence(memberId: ObjectId, likeRefId: ObjectId): Promise<MeLiked[]> {
		const result = await this.likeModel.findOne({ memberId, likeRefId }).lean().exec();
		return result ? [{ memberId, likeRefId, myFavorite: true }] : [];
	}

	/** "Saved jobs": jobs the member liked, newest first */
	public async getFavoriteJobs(memberId: ObjectId, input: OrdinaryInquiry): Promise<Jobs> {
		const { page, limit } = input;
		const match: T = { likeGroup: LikeGroup.JOB, memberId };

		const data: T[] = await this.likeModel
			.aggregate([
				{ $match: match },
				{ $sort: { createdAt: -1 } },
				{ $lookup: { from: 'jobs', localField: 'likeRefId', foreignField: '_id', as: 'favoriteJob' } },
				{ $unwind: '$favoriteJob' },
				{ $match: { 'favoriteJob.jobStatus': { $ne: JobStatus.DELETE } } },
				{
					$facet: {
						list: [
							{ $skip: (page - 1) * limit },
							{ $limit: limit },
							{
								$lookup: {
									from: 'members',
									localField: 'favoriteJob.memberId',
									foreignField: '_id',
									as: 'favoriteJob.memberData',
								},
							},
							{ $unwind: '$favoriteJob.memberData' },
							{ $replaceRoot: { newRoot: '$favoriteJob' } },
							lookupAuthMemberLiked(memberId),
							{ $project: { 'memberData.memberPassword': 0, 'memberData.memberPhone': 0 } },
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();

		return data[0] as Jobs;
	}
}
