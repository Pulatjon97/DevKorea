import type { ObjectId } from 'mongoose';

export interface T {
	[key: string]: any;
}

/** Input for the *StatsEditor helpers: $inc one numeric field of one document */
export interface StatisticModifier {
	_id: ObjectId;
	targetKey: string;
	modifier: number;
}
