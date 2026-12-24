import { FreezePeriod } from './enums/member.enum';
import { BadRequestException } from '@nestjs/common';
import { ObjectId } from 'bson';
import * as path from 'path';
import { v4 as uuidv4 } from 'uuid';
import { Message } from './enums/common.enum';
import { T } from './types/common';

/** SORTING: fields a client may sort by (checked with @IsIn in the DTOs) */
export const availableMemberSorts = ['createdAt', 'updatedAt', 'memberLikes', 'memberViews', 'memberRank'];
export const availableCompanySorts = [
	'createdAt',
	'updatedAt',
	'memberLikes',
	'memberViews',
	'memberRank',
	'memberJobs',
];
export const availableDeveloperSorts = [
	'createdAt',
	'updatedAt',
	'memberLikes',
	'memberViews',
	'memberRank',
	'memberExperience',
];
export const availableJobSorts = [
	'createdAt',
	'updatedAt',
	'jobViews',
	'jobLikes',
	'jobRank',
	'jobApplications',
	'jobSalaryMax',
	'jobDeadline',
];
export const availableApplicationSorts = ['createdAt', 'updatedAt'];
export const availableCompanyApplicationSorts = [...availableApplicationSorts, 'matchScore'];
export const availableBoardArticleSorts = ['createdAt', 'updatedAt', 'articleLikes', 'articleViews', 'articleComments'];
export const availableCommentSorts = ['createdAt', 'updatedAt'];
export const availableNoticeSorts = ['createdAt', 'updatedAt'];

/** IMAGE UPLOADS */
export const validMimeTypes = ['image/png', 'image/jpg', 'image/jpeg', 'image/webp'];
export const uploadTargets = ['member', 'job', 'article'];
export const getSerialForImage = (filename: string) => {
	const ext = path.parse(filename).ext.toLowerCase();
	return uuidv4() + ext;
};

/** IDs: string -> ObjectId. A bad string becomes a clear 400 instead of a crash. */
export const shapeIntoMongoObjectId = (target: any) => {
	if (typeof target !== 'string') return target;
	if (!ObjectId.isValid(target)) throw new BadRequestException(Message.INVALID_ID);
	return new ObjectId(target);
};

/** SEARCH: escape user text before putting it into a RegExp (prevents regex injection) */
export const escapeRegex = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** AGGREGATION STAGES (reused by many services) */
export const lookupMember = {
	$lookup: {
		from: 'members',
		localField: 'memberId',
		foreignField: '_id',
		as: 'memberData',
	},
};

export const lookupJob = {
	$lookup: {
		from: 'jobs',
		localField: 'jobId',
		foreignField: '_id',
		as: 'jobData',
	},
};

export const lookupCompany = {
	$lookup: {
		from: 'members',
		localField: 'companyId',
		foreignField: '_id',
		as: 'companyData',
	},
};

/** Hide private fields of joined members (passwords are already select:false on the model only) */
export const memberDataProjection = {
	'memberData.memberPassword': 0,
	'memberData.memberPhone': 0,
};

/** meLiked: did the logged-in member like this document? */
export const lookupAuthMemberLiked = (memberId: T, targetRefId: string = '$_id') => {
	return {
		$lookup: {
			from: 'likes',
			let: { localLikeRefId: targetRefId, localMemberId: memberId, localMyFavorite: true },
			pipeline: [
				{
					$match: {
						$expr: {
							$and: [{ $eq: ['$likeRefId', '$$localLikeRefId'] }, { $eq: ['$memberId', '$$localMemberId'] }],
						},
					},
				},
				{ $project: { _id: 0, memberId: 1, likeRefId: 1, myFavorite: '$$localMyFavorite' } },
			],
			as: 'meLiked',
		},
	};
};

/** meFollowed: does the logged-in member follow this member? */
export const lookupAuthMemberFollowed = (input: { followerId: T; followingId: string }) => {
	const { followerId, followingId } = input;
	return {
		$lookup: {
			from: 'follows',
			let: { localFollowerId: followerId, localFollowingId: followingId, localMyFavorite: true },
			pipeline: [
				{
					$match: {
						$expr: {
							$and: [{ $eq: ['$followerId', '$$localFollowerId'] }, { $eq: ['$followingId', '$$localFollowingId'] }],
						},
					},
				},
				{ $project: { _id: 0, followerId: 1, followingId: 1, myFollowing: '$$localMyFavorite' } },
			],
			as: 'meFollowed',
		},
	};
};

export const lookupFollowingData = {
	$lookup: { from: 'members', localField: 'followingId', foreignField: '_id', as: 'followingData' },
};

export const lookupFollowerData = {
	$lookup: { from: 'members', localField: 'followerId', foreignField: '_id', as: 'followerData' },
};

/** RANKING weights used by the scheduler */
export const JOB_RANK_WEIGHTS = { views: 1, likes: 2, comments: 2, applications: 5 };
export const MEMBER_RANK_WEIGHTS = { views: 1, likes: 2, followers: 3, articles: 2, jobs: 3 };

/** FREEZE: when a freeze that starts at `from` ends. Jan 31 + 1 month is the last day of February. */
export const freezeEnd = (period: FreezePeriod, from: Date = new Date()): Date => {
	const end = new Date(from);
	if (period === FreezePeriod.ONE_WEEK) {
		end.setUTCDate(end.getUTCDate() + 7);
		return end;
	}
	const day = end.getUTCDate();
	end.setUTCMonth(end.getUTCMonth() + (period === FreezePeriod.ONE_MONTH ? 1 : 3));
	if (end.getUTCDate() !== day) end.setUTCDate(0);
	return end;
};
