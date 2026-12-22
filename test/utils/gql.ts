import { INestApplication } from '@nestjs/common';
import request from 'supertest';

export interface GqlResult<T = any> {
	data?: T;
	errors?: { message: string; extensions?: { code?: string; status?: number } }[];
}

/** Sends one GraphQL operation and returns { data, errors } */
export const gql = async <T = any>(
	app: INestApplication,
	query: string,
	variables: Record<string, unknown> = {},
	token?: string,
): Promise<GqlResult<T>> => {
	const req = request(app.getHttpServer()).post('/graphql').send({ query, variables });
	if (token) req.set('Authorization', `Bearer ${token}`);
	const res = await req;
	return res.body;
};
