import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { ObjectId } from 'mongoose';
import { View } from '../../libs/dto/view/view';
import { ViewInput } from '../../libs/dto/view/view.input';
import { OrdinaryInquiry } from '../../libs/dto/common';
import { Jobs } from '../../libs/dto/job/job';
import { ViewGroup } from '../../libs/enums/view.enum';
import { JobStatus } from '../../libs/enums/job.enum';
import { lookupAuthMemberLiked } from '../../libs/config';
import { T } from '../../libs/types/common';

@Injectable()
export class ViewService {
	constructor(@InjectModel('View') private readonly viewModel: Model<View>) {}

	/**
	 * Records the first view of a member on a document.
	 * Returns the new View, or null if this member already viewed it.
	 * The unique index makes this safe even when two requests arrive together.
	 */
	public async recordView(input: ViewInput): Promise<View | null> {
		try {
			return await this.viewModel.create(input);
		} catch (err) {
			if (err?.code === 11000) return null;
			throw err;
		}
	}

	/** "Recently viewed jobs" */
	public async getVisitedJobs(memberId: ObjectId, input: OrdinaryInquiry): Promise<Jobs> {
		const { page, limit } = input;
		const match: T = { viewGroup: ViewGroup.JOB, memberId };

		const data: T[] = await this.viewModel
			.aggregate([
				{ $match: match },
				{ $sort: { updatedAt: -1 } },
				{ $lookup: { from: 'jobs', localField: 'viewRefId', foreignField: '_id', as: 'visitedJob' } },
				{ $unwind: '$visitedJob' },
				{ $match: { 'visitedJob.jobStatus': { $ne: JobStatus.DELETE } } },
				{
					$facet: {
						list: [
							{ $skip: (page - 1) * limit },
							{ $limit: limit },
							{
								$lookup: {
									from: 'members',
									localField: 'visitedJob.memberId',
									foreignField: '_id',
									as: 'visitedJob.memberData',
								},
							},
							{ $unwind: '$visitedJob.memberData' },
							{ $replaceRoot: { newRoot: '$visitedJob' } },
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
