import { registerEnumType } from '@nestjs/graphql';

export enum BoardArticleCategory {
	FREE = 'FREE',
	QNA = 'QNA', // tech questions
	CAREER = 'CAREER', // interviews, salaries, job hunting
	LIFE_IN_KOREA = 'LIFE_IN_KOREA', // visas, housing, daily life
	NEWS = 'NEWS',
}
registerEnumType(BoardArticleCategory, { name: 'BoardArticleCategory' });

export enum BoardArticleStatus {
	ACTIVE = 'ACTIVE',
	DELETE = 'DELETE',
}
registerEnumType(BoardArticleStatus, { name: 'BoardArticleStatus' });
