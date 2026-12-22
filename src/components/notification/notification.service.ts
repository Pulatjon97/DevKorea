import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import type { ObjectId } from 'mongoose';
import { Notification, Notifications } from '../../libs/dto/notification/notification';
import { NotificationInput, NotificationsInquiry } from '../../libs/dto/notification/notification.input';
import { NotificationStatus } from '../../libs/enums/notification.enum';
import { Message } from '../../libs/enums/common.enum';
import { T } from '../../libs/types/common';

@Injectable()
export class NotificationService {
	private readonly logger = new Logger(NotificationService.name);

	constructor(@InjectModel('Notification') private readonly notificationModel: Model<Notification>) {}

	/** Never notify yourself, and never let a failed notification break the main action */
	public async createNotification(input: NotificationInput): Promise<void> {
		if (String(input.authorId) === String(input.receiverId)) return;
		try {
			await this.notificationModel.create(input);
		} catch (err) {
			this.logger.warn(`Notification not saved: ${err?.message}`);
		}
	}

	public async getNotifications(memberId: ObjectId, input: NotificationsInquiry): Promise<Notifications> {
		const { page, limit, search } = input;
		const match: T = { receiverId: memberId };
		if (search?.notificationStatus) match.notificationStatus = search.notificationStatus;

		const [data, unreadCount] = await Promise.all([
			this.notificationModel
				.aggregate([
					{ $match: match },
					{ $sort: { createdAt: -1 } },
					{
						$facet: {
							list: [
								{ $skip: (page - 1) * limit },
								{ $limit: limit },
								{ $lookup: { from: 'members', localField: 'authorId', foreignField: '_id', as: 'authorData' } },
								{ $unwind: { path: '$authorData', preserveNullAndEmptyArrays: true } },
								{ $project: { 'authorData.memberPassword': 0, 'authorData.memberPhone': 0 } },
							],
							metaCounter: [{ $count: 'total' }],
						},
					},
				])
				.exec(),
			this.notificationModel
				.countDocuments({ receiverId: memberId, notificationStatus: NotificationStatus.WAIT })
				.exec(),
		]);

		return { ...(data[0] as T), unreadCount } as Notifications;
	}

	public async markNotificationRead(memberId: ObjectId, notificationId: ObjectId): Promise<Notification> {
		const result = await this.notificationModel
			.findOneAndUpdate(
				{ _id: notificationId, receiverId: memberId },
				{ notificationStatus: NotificationStatus.READ },
				{ new: true },
			)
			.exec();
		if (!result) throw new NotFoundException(Message.NO_DATA_FOUND);
		return result;
	}

	/** Returns how many notifications were marked as read */
	public async markAllNotificationsRead(memberId: ObjectId): Promise<number> {
		const result = await this.notificationModel
			.updateMany(
				{ receiverId: memberId, notificationStatus: NotificationStatus.WAIT },
				{ notificationStatus: NotificationStatus.READ },
			)
			.exec();
		return result.modifiedCount;
	}
}
