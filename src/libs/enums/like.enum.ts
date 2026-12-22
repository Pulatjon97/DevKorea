import { registerEnumType } from '@nestjs/graphql';

/** Liking a JOB also works as "save job" */
export enum LikeGroup {
	MEMBER = 'MEMBER',
	ARTICLE = 'ARTICLE',
	JOB = 'JOB',
}
registerEnumType(LikeGroup, { name: 'LikeGroup' });
