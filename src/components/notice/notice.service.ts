import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { ObjectId } from 'mongoose';
import { Notice, Notices } from '../../libs/dto/notice/notice';
import { NoticeInput, NoticesInquiry, NoticeUpdate } from '../../libs/dto/notice/notice.input';
import { NoticeStatus } from '../../libs/enums/notice.enum';
import { Direction, Message } from '../../libs/enums/common.enum';
import { T } from '../../libs/types/common';

@Injectable()
export class NoticeService {
	constructor(@InjectModel('Notice') private readonly noticeModel: Model<Notice>) {}

	public async createNotice(memberId: ObjectId, input: NoticeInput): Promise<Notice> {
		input.memberId = memberId;
		try {
			return await this.noticeModel.create(input);
		} catch (err) {
			throw new BadRequestException(err?.message ?? Message.CREATE_FAILED);
		}
	}

	public async getNotice(noticeId: ObjectId): Promise<Notice> {
		const result = await this.noticeModel.findOne({ _id: noticeId, noticeStatus: NoticeStatus.ACTIVE }).exec();
		if (!result) throw new NotFoundException(Message.NO_DATA_FOUND);
		return result;
	}

	/** Public list (ACTIVE only). Admins may pass noticeStatus to see HOLD / DELETE too. */
	public async getNotices(input: NoticesInquiry, isAdmin = false): Promise<Notices> {
		const match: T = { noticeStatus: NoticeStatus.ACTIVE };
		if (input.search?.noticeCategory) match.noticeCategory = input.search.noticeCategory;
		if (isAdmin) {
			if (input.search?.noticeStatus) match.noticeStatus = input.search.noticeStatus;
			else delete match.noticeStatus;
		}
		const sort: T = { [input.sort ?? 'createdAt']: input.direction ?? Direction.DESC, _id: -1 };

		const result: T[] = await this.noticeModel
			.aggregate([
				{ $match: match },
				{ $sort: sort },
				{
					$facet: {
						list: [{ $skip: (input.page - 1) * input.limit }, { $limit: input.limit }],
						metaCounter: [{ $count: 'total' }],
					},
				},
			])
			.exec();
		return result[0] as Notices;
	}

	public async updateNotice(input: NoticeUpdate): Promise<Notice> {
		const { _id, ...update } = input;
		const result = await this.noticeModel.findByIdAndUpdate(_id, update, { new: true, runValidators: true }).exec();
		if (!result) throw new BadRequestException(Message.UPDATE_FAILED);
		return result;
	}

	public async removeNotice(noticeId: ObjectId): Promise<Notice> {
		const result = await this.noticeModel.findByIdAndDelete(noticeId).exec();
		if (!result) throw new BadRequestException(Message.REMOVE_FAILED);
		return result;
	}
}
