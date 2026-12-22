import type { ObjectId } from 'mongoose';
import { ViewGroup } from '../../enums/view.enum';

/** Internal only */
export interface ViewInput {
	memberId: ObjectId;
	viewRefId: ObjectId;
	viewGroup: ViewGroup;
}
