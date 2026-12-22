import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { ObjectId } from 'mongoose';
import { BoardArticle, BoardArticles } from '../../libs/dto/board-article/board-article';
import {
	AllBoardArticlesInquiry,
	BoardArticleInput,
	BoardArticlesInquiry,
} from '../../libs/dto/board-article/board-article.input';
import { BoardArticleUpdate } from '../../libs/dto/board-article/board-article.update';
import { BoardArticleStatus } from '../../libs/enums/board-article.enum';
import { Direction, Message } from '../../libs/enums/common.enum';
import { ViewGroup } from '../../libs/enums/view.enum';
import { LikeGroup } from '../../libs/enums/like.enum';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';
import { escapeRegex, lookupAuthMemberLiked, lookupMember, shapeIntoMongoObjectId } from '../../libs/config';
import { StatisticModifier, T } from '../../libs/types/common';
import { MemberService } from '../member/member.service';
import { ViewService } from '../view/view.service';
import { LikeService } from '../like/like.service';
import { NotificationService } from '../notification/notification.service';

const AUTHOR_PRIVATE = { 'memberData.memberPassword': 0, 'memberData.memberPhone': 0 };

@Injectable()
export class BoardArticleService {
	constructor(
		@InjectModel('BoardArticle') private readonly boardArticleModel: Model<BoardArticle>,
		private readonly memberService: MemberService,
		private readonly viewService: ViewService,
		private readonly likeService: LikeService,
		private readonly notificationService: NotificationService,
	) {}

	public async createBoardArticle(memberId: ObjectId, input: BoardArticleInput): Promise<BoardArticle> {
		input.memberId = memberId;
		try {
			const result = await this.boardArticleModel.create(input);
			await this.memberService.memberStatsEditor({ _id: memberId, targetKey: 'memberArticles', modifier: 1 });
			return result;
		} catch (err) {
			throw new BadRequestException(err?.message ?? Message.CREATE_FAILED);
		}
	}

	public async getBoardArticle(memberId: ObjectId | null, articleId: ObjectId): Promise<BoardArticle> {
		const article = (await this.boardArticleModel
			.findOne({ _id: articleId, articleStatus: BoardArticleStatus.ACTIVE })
			.lean()
			.exec()) as BoardArticle;
		if (!article) throw new NotFoundException(Message.NO_DATA_FOUND);

		if (memberId) {
			const newView = await this.viewService.recordView({
				memberId,
				viewRefId: articleId,
				viewGroup: ViewGroup.ARTICLE,
			});
			if (newView) {
				await this.boardArticleStatsEditor({ _id: articleId, targetKey: 'articleViews', modifier: 1 });
				article.articleViews++;
			}
			article.meLiked = await this.likeService.checkLikeExistence(memberId, articleId);
		}

		article.memberData = await this.memberService.getMember(null, article.memberId);
		return article;
	}

	/** Author edits or soft-deletes (articleStatus: DELETE) their own article */
	public async updateBoardArticle(memberId: ObjectId, input: BoardArticleUpdate): Promise<BoardArticle> {
		const { _id, ...update } = input;
		const result = await this.boardArticleModel
			.findOneAndUpdate({ _id, memberId, articleStatus: BoardArticleStatus.ACTIVE }, update, { new: true })
			.exec();
		if (!result) throw new BadRequestException(Message.UPDATE_FAILED);

		if (input.articleStatus === BoardArticleStatus.DELETE) {
			await this.memberService.memberStatsEditor({ _id: memberId, targetKey: 'memberArticles', modifier: -1 });
		}
		return result;
	}

	public async getBoardArticles(memberId: ObjectId | null, input: BoardArticlesInquiry): Promise<BoardArticles> {
		const { articleCategory, text, memberId: authorId } = input.search;
		const match: T = { articleStatus: BoardArticleStatus.ACTIVE };
		if (articleCategory) match.articleCategory = articleCategory;
		if (text) {
			const regex = new RegExp(escapeRegex(text), 'i');
			match.$or = [{ articleTitle: regex }, { articleContent: regex }];
		}
		if (authorId) match.memberId = shapeIntoMongoObjectId(authorId);

		return await this.paginate(match, input, memberId);
	}

	public async likeTargetBoardArticle(memberId: ObjectId, likeRefId: ObjectId): Promise<BoardArticle> {
		const target = await this.boardArticleModel
			.findOne({ _id: likeRefId, articleStatus: BoardArticleStatus.ACTIVE })
			.lean()
			.exec();
		if (!target) throw new NotFoundException(Message.NO_DATA_FOUND);

		const modifier = await this.likeService.toggleLike({ memberId, likeRefId, likeGroup: LikeGroup.ARTICLE });
		await this.boardArticleStatsEditor({ _id: likeRefId, targetKey: 'articleLikes', modifier });

		if (modifier > 0) {
			await this.notificationService.createNotification({
				notificationType: NotificationType.LIKE,
				notificationGroup: NotificationGroup.ARTICLE,
				notificationTitle: `Someone liked your post "${target.articleTitle}"`,
				authorId: memberId,
				receiverId: target.memberId,
				articleId: likeRefId,
			});
		}
		return await this.getBoardArticle(memberId, likeRefId);
	}

	/** Used by CommentService */
	public async findActiveArticle(articleId: ObjectId): Promise<BoardArticle | null> {
		return (await this.boardArticleModel
			.findOne({ _id: articleId, articleStatus: BoardArticleStatus.ACTIVE })
			.lean()
			.exec()) as BoardArticle;
	}

	/** ADMIN */

	public async getAllBoardArticlesByAdmin(input: AllBoardArticlesInquiry): Promise<BoardArticles> {
		const { articleStatus, articleCategory } = input.search;
		const match: T = {};
		if (articleStatus) match.articleStatus = articleStatus;
		if (articleCategory) match.articleCategory = articleCategory;
		return await this.paginate(match, input, null);
	}

	public async updateBoardArticleByAdmin(input: BoardArticleUpdate): Promise<BoardArticle> {
		const { _id, ...update } = input;
		const result = await this.boardArticleModel
			.findOneAndUpdate({ _id, articleStatus: BoardArticleStatus.ACTIVE }, update, { new: true })
			.exec();
		if (!result) throw new BadRequestException(Message.UPDATE_FAILED);

		if (input.articleStatus === BoardArticleStatus.DELETE) {
			// the AUTHOR's counter goes down, not the admin's
			await this.memberService.memberStatsEditor({ _id: result.memberId, targetKey: 'memberArticles', modifier: -1 });
		}
		return result;
	}

	public async removeBoardArticleByAdmin(articleId: ObjectId): Promise<BoardArticle> {
		const result = await this.boardArticleModel
			.findOneAndDelete({ _id: articleId, articleStatus: BoardArticleStatus.DELETE })
			.exec();
		if (!result) throw new BadRequestException(Message.REMOVE_FAILED);
		return result;
	}

	public async boardArticleStatsEditor(input: StatisticModifier): Promise<BoardArticle> {
		const { _id, targetKey, modifier } = input;
		return await this.boardArticleModel
			.findByIdAndUpdate(_id, { $inc: { [targetKey]: modifier } }, { new: true })
			.exec();
	}

	private async paginate(
		match: T,
		input: { page: number; limit: number; sort?: string; direction?: Direction },
		memberId: ObjectId | null,
	): Promise<BoardArticles> {
		const sort: T = { [input.sort ?? 'createdAt']: input.direction ?? Direction.DESC, _id: -1 };
		const result: T[] = await this.boardArticleModel
			.aggregate([
				{ $match: match },
				{ $sort: sort },
				{
					$facet: {
						list: [
							{ $skip: (input.page - 1) * input.limit },
							{ $limit: input.limit },
							lookupAuthMemberLiked(memberId),
							lookupMember,
							{ $unwind: '$memberData' },
							{ $project: AUTHOR_PRIVATE },
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0] as BoardArticles;
	}
}
