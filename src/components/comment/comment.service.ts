import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { ObjectId } from 'mongoose';
import { Comment, Comments } from '../../libs/dto/comment/comment';
import { CommentInput, CommentsInquiry } from '../../libs/dto/comment/comment.input';
import { CommentUpdate } from '../../libs/dto/comment/comment.update';
import { CommentGroup, CommentStatus } from '../../libs/enums/comment.enum';
import { Direction, Message } from '../../libs/enums/common.enum';
import { NotificationGroup, NotificationType } from '../../libs/enums/notification.enum';
import { lookupMember, shapeIntoMongoObjectId } from '../../libs/config';
import { T } from '../../libs/types/common';
import { MemberService } from '../member/member.service';
import { JobService } from '../job/job.service';
import { BoardArticleService } from '../board-article/board-article.service';
import { NotificationService } from '../notification/notification.service';

interface CommentTarget {
	ownerId: ObjectId; // who gets the notification
	title: string;
}

@Injectable()
export class CommentService {
	constructor(
		@InjectModel('Comment') private readonly commentModel: Model<Comment>,
		private readonly memberService: MemberService,
		private readonly jobService: JobService,
		private readonly boardArticleService: BoardArticleService,
		private readonly notificationService: NotificationService,
	) {}

	public async createComment(memberId: ObjectId, input: CommentInput): Promise<Comment> {
		input.memberId = memberId;
		input.commentRefId = shapeIntoMongoObjectId(input.commentRefId);

		// the thing we comment on must exist and be visible
		const target = await this.findTarget(input.commentGroup, input.commentRefId);
		if (!target) throw new NotFoundException(Message.NO_DATA_FOUND);

		let result: Comment;
		try {
			result = await this.commentModel.create(input);
		} catch (err) {
			throw new BadRequestException(err?.message ?? Message.CREATE_FAILED);
		}

		await this.commentStatsModifier(input.commentGroup, input.commentRefId, 1);
		await this.notificationService.createNotification({
			notificationType: NotificationType.COMMENT,
			notificationGroup: this.toNotificationGroup(input.commentGroup),
			notificationTitle: `New comment on "${target.title}"`,
			notificationDesc: input.commentContent.slice(0, 100),
			authorId: memberId,
			receiverId: target.ownerId,
			jobId: input.commentGroup === CommentGroup.JOB ? input.commentRefId : undefined,
			articleId: input.commentGroup === CommentGroup.ARTICLE ? input.commentRefId : undefined,
		});
		return result;
	}

	/** Author edits or soft-deletes (commentStatus: DELETE) their own comment */
	public async updateComment(memberId: ObjectId, input: CommentUpdate): Promise<Comment> {
		const { _id, ...update } = input;
		// only ACTIVE comments match, so deleting twice can never subtract twice
		const result = await this.commentModel
			.findOneAndUpdate({ _id, memberId, commentStatus: CommentStatus.ACTIVE }, update, { new: true })
			.exec();
		if (!result) throw new BadRequestException(Message.UPDATE_FAILED);

		if (input.commentStatus === CommentStatus.DELETE) {
			await this.commentStatsModifier(result.commentGroup, result.commentRefId, -1);
		}
		return result;
	}

	public async getComments(input: CommentsInquiry): Promise<Comments> {
		const match: T = {
			commentRefId: shapeIntoMongoObjectId(input.search.commentRefId),
			commentStatus: CommentStatus.ACTIVE,
		};
		const sort: T = { [input.sort ?? 'createdAt']: input.direction ?? Direction.DESC, _id: -1 };

		const result: T[] = await this.commentModel
			.aggregate([
				{ $match: match },
				{ $sort: sort },
				{
					$facet: {
						list: [
							{ $skip: (input.page - 1) * input.limit },
							{ $limit: input.limit },
							lookupMember,
							{ $unwind: '$memberData' },
							{ $project: { 'memberData.memberPassword': 0, 'memberData.memberPhone': 0 } },
						],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0] as Comments;
	}

	/** ADMIN: hard delete. Only an ACTIVE comment still counts, so only then do we subtract. */
	public async removeCommentByAdmin(commentId: ObjectId): Promise<Comment> {
		const result = await this.commentModel.findByIdAndDelete(commentId).exec();
		if (!result) throw new BadRequestException(Message.REMOVE_FAILED);

		if (result.commentStatus === CommentStatus.ACTIVE) {
			await this.commentStatsModifier(result.commentGroup, result.commentRefId, -1);
		}
		return result;
	}

	private async findTarget(group: CommentGroup, refId: ObjectId): Promise<CommentTarget | null> {
		switch (group) {
			case CommentGroup.JOB: {
				const job = await this.jobService.findVisibleJob(refId);
				return job ? { ownerId: job.memberId, title: job.jobTitle } : null;
			}
			case CommentGroup.ARTICLE: {
				const article = await this.boardArticleService.findActiveArticle(refId);
				return article ? { ownerId: article.memberId, title: article.articleTitle } : null;
			}
			case CommentGroup.MEMBER: {
				const member = await this.memberService.getMember(null, refId).catch((): null => null);
				return member ? { ownerId: member._id, title: 'your profile' } : null;
			}
			default:
				return null;
		}
	}

	private async commentStatsModifier(group: CommentGroup, refId: ObjectId, modifier: number): Promise<void> {
		switch (group) {
			case CommentGroup.JOB:
				await this.jobService.jobStatsEditor({ _id: refId, targetKey: 'jobComments', modifier });
				break;
			case CommentGroup.ARTICLE:
				await this.boardArticleService.boardArticleStatsEditor({ _id: refId, targetKey: 'articleComments', modifier });
				break;
			case CommentGroup.MEMBER:
				await this.memberService.memberStatsEditor({ _id: refId, targetKey: 'memberComments', modifier });
				break;
		}
	}

	private toNotificationGroup(group: CommentGroup): NotificationGroup {
		if (group === CommentGroup.JOB) return NotificationGroup.JOB;
		if (group === CommentGroup.ARTICLE) return NotificationGroup.ARTICLE;
		return NotificationGroup.MEMBER;
	}
}
