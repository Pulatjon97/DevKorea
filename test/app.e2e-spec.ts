/**
 * Runs anywhere, no database needed.
 * Checks the parts of the API that answer before touching MongoDB:
 * health, input validation, authentication and id checks.
 */
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { createOfflineApp } from './utils/offline-app';
import { gql } from './utils/gql';
import { Message } from '../src/libs/enums/common.enum';
import { MemberUpdate } from '../src/libs/dto/member/member.update';

describe('DevKorea API (offline)', () => {
	let app: INestApplication;

	beforeAll(async () => {
		app = await createOfflineApp();
	});

	afterAll(async () => {
		await app.close();
	});

	it('GET /health', async () => {
		const res = await request(app.getHttpServer()).get('/health').expect(200);
		expect(res.body.status).toBe('ok');
	});

	it('query health', async () => {
		const res = await gql(app, '{ health { status service } }');
		expect(res.data.health).toEqual({ status: 'ok', service: 'DevKorea API' });
	});

	describe('validation', () => {
		it('rejects a nick with spaces and a short password', async () => {
			const res = await gql(
				app,
				`mutation { signup(input: { memberNick: "bad nick", memberPassword: "123", memberPhone: "010-1234-5678" }) { _id } }`,
			);
			expect(res.errors[0].message).toContain('memberNick may contain only letters, numbers and _');
			expect(res.errors[0].message).toContain('memberPassword must be longer than or equal to 6 characters');
		});

		it('does not allow signing up as ADMIN', async () => {
			const res = await gql(
				app,
				`mutation { signup(input: { memberNick: "hacker", memberPassword: "123456", memberPhone: "010-1234-5678", memberType: ADMIN }) { _id } }`,
			);
			expect(res.errors[0].message).toContain('memberType must be one of the following values: DEVELOPER, COMPANY');
		});

		it('validates nested search filters (limit and experience range)', async () => {
			const res = await gql(
				app,
				`{ getJobs(input: { page: 1, limit: 500, search: { myExperience: -1 } }) { list { _id } } }`,
			);
			expect(res.errors[0].message).toContain('limit must not be greater than 100');
			expect(res.errors[0].message).toContain('myExperience must not be less than 0');
		});

		it('rejects a skill level outside 1-100', async () => {
			const errors = await validate(
				plainToInstance(MemberUpdate, {
					memberSkillLevels: [
						{ skill: 'REACT', level: 0 },
						{ skill: 'NESTJS', level: 101 },
					],
				}),
			);
			expect(errors[0].children).toHaveLength(2);
			const ok = plainToInstance(MemberUpdate, { memberSkillLevels: [{ skill: 'REACT', level: 100 }] });
			expect(await validate(ok)).toHaveLength(0);
		});

		it('rejects a sort field that is not allowed', async () => {
			const res = await gql(
				app,
				`{ getJobs(input: { page: 1, limit: 10, sort: "memberPassword", search: {} }) { list { _id } } }`,
			);
			expect(res.errors[0].message).toContain('sort must be one of the following values');
		});

		it('rejects an unknown enum value at the GraphQL level', async () => {
			const res = await gql(
				app,
				`{ getJobs(input: { page: 1, limit: 10, search: { locationList: [TOKYO] } }) { list { _id } } }`,
			);
			expect(res.errors[0].extensions.code).toBe('GRAPHQL_VALIDATION_FAILED');
		});
	});

	describe('authentication', () => {
		it('asks for a token on protected operations', async () => {
			const res = await gql(app, '{ getMyProfile { _id } }');
			expect(res.errors[0].message).toBe(Message.TOKEN_NOT_EXIST);
			expect(res.errors[0].extensions.status).toBe(401);
		});

		it('rejects a fake token', async () => {
			const res = await gql(app, '{ getMyProfile { _id } }', {}, 'not.a.real.token');
			expect(res.errors[0].message).toBe(Message.NOT_AUTHENTICATED);
		});

		it('protects role-only mutations too', async () => {
			const res = await gql(app, 'mutation { runBatchByAdmin { closedJobs } }');
			expect(res.errors[0].message).toBe(Message.TOKEN_NOT_EXIST);
		});
	});

	describe('ids', () => {
		it('a bad id is a clear 400, not a crash', async () => {
			const res = await gql(app, '{ getJob(jobId: "hello") { _id } }');
			expect(res.errors[0].message).toBe(Message.INVALID_ID);
			expect(res.errors[0].extensions.status).toBe(400);
		});
	});
});
