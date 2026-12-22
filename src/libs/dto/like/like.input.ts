import type { ObjectId } from 'mongoose';
import { LikeGroup } from '../../enums/like.enum';

/** Internal only: built by the services, never sent by a client */
export interface LikeInput {
	memberId: ObjectId;
	likeRefId: ObjectId;
	likeGroup: LikeGroup;
}
 