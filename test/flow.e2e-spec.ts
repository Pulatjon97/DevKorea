/**
 * Full user journey against a REAL MongoDB.
 * Runs only when MONGO_TEST is set, and only on a database whose name contains "test":
 *   MONGO_TEST="mongodb+srv://.../devkorea-test" npm run test:e2e
 * The test database is dropped at the end.
 */
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import { Connection, Model } from 'mongoose';
import { AppModule } from '../src/app.module';
import { Message } from '../src/libs/enums/common.enum';
import { gql } from './utils/gql';

const MONGO_TEST = process.env.MONGO_TEST;
const describeIfDb = MONGO_TEST ? describe : describe.skip;

describeIfDb('DevKorea user journey (real database)', () => {
	let app: INestApplication;
	const run = Date.now().toString(36);
	const nick = (name: string) => `${name}_${run}`.slice(0, 20);
	const phone = () => `010-${Math.floor(1000 + Math.random() * 8999)}-${Math.floor(1000 + Math.random() * 8999)}`;
	const future = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();

	let companyToken: string;
	let developerToken: string;
	let developer2Token: string;
	let adminToken: string;
	let companyId: string;
	let developerId: string;
	let jobId: string;
	let applicationId: string;

	const signup = async (memberNick: string, memberType: 'DEVELOPER' | 'COMPANY', extra = '') => {
		const res = await gql(
			app,
			`mutation { signup(input: { memberNick: "${memberNick}", memberPassword: "secret123", memberPhone: "${phone()}", memberType: ${memberType} ${extra} }) { _id memberType accessToken } }`,
		);
		expect(res.errors).toBeUndefined();
		return res.data.signup;
	};

	beforeAll(async () => {
		const dbName = new URL(MONGO_TEST.replace('mongodb+srv://', 'http://').replace('mongodb://', 'http://')).pathname;
		if (!/test/i.test(dbName)) throw new Error('MONGO_TEST must point to a database whose name contains "test"');

		process.env.MONGO_DEV = MONGO_TEST;
		process.env.NODE_ENV = 'test';
		process.env.SECRET_TOKEN = process.env.SECRET_TOKEN ?? 'test-secret';
		process.env.BATCH_ENABLED = 'false';

		const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
		app = moduleRef.createNestApplication({ logger: false });
		app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidUnknownValues: false }));
		await app.init();
		await app.get<Connection>(getConnectionToken()).syncIndexes(); // unique indexes must exist for the duplicate checks
	});

	afterAll(async () => {
		if (!app) return;
		await app.get<Connection>(getConnectionToken()).dropDatabase();
		await app.close();
	});

	it('signs up a company and two developers', async () => {
		const company = await signup(nick('acme'), 'COMPANY', ', companyName: "Acme Korea"');
		const developer = await signup(nick('aziz'), 'DEVELOPER');
		const developer2 = await signup(nick('mina'), 'DEVELOPER');
		companyToken = company.accessToken;
		developerToken = developer.accessToken;
		developer2Token = developer2.accessToken;
		companyId = company._id;
		developerId = developer._id;
		expect(company.memberType).toBe('COMPANY');
	});

	it('a company account needs a company name', async () => {
		const res = await gql(
			app,
			`mutation { signup(input: { memberNick: "${nick('noname')}", memberPassword: "secret123", memberPhone: "${phone()}", memberType: COMPANY }) { _id } }`,
		);
		expect(res.errors[0].message).toContain('companyName is required');
	});

	it('rejects a duplicate nick', async () => {
		const res = await gql(
			app,
			`mutation { signup(input: { memberNick: "${nick('aziz')}", memberPassword: "secret123", memberPhone: "${phone()}" }) { _id } }`,
		);
		expect(res.errors[0].message).toBe(Message.USED_MEMBER_NICK_OR_PHONE);
	});

	it('logs in with the right password only', async () => {
		const ok = await gql(
			app,
			`mutation { login(input: { memberNick: "${nick('aziz')}", memberPassword: "secret123" }) { accessToken } }`,
		);
		expect(ok.data.login.accessToken).toBeTruthy();
		const bad = await gql(
			app,
			`mutation { login(input: { memberNick: "${nick('aziz')}", memberPassword: "wrong123" }) { accessToken } }`,
		);
		expect(bad.errors[0].message).toBe(Message.WRONG_PASSWORD);
	});

	it('developers update their profile', async () => {
		const res = await gql(
			app,
			`mutation { updateMember(input: { memberTitle: "Backend Developer", memberSkills: [NESTJS, MONGODB], memberExperience: 2, memberKoreanLevel: BASIC, memberOpenToWork: true, memberNeedsVisa: true, memberLocation: SEOUL }) { memberTitle memberSkills accessToken } }`,
			{},
			developerToken,
		);
		expect(res.data.updateMember.memberSkills).toEqual(['NESTJS', 'MONGODB']);
	});

	it('only companies can post jobs', async () => {
		const res = await gql(app, `mutation { createJob(input: ${jobInput()}) { _id } }`, {}, developerToken);
		expect(res.errors[0].message).toBe(Message.ONLY_SPECIFIC_ROLES_ALLOWED);
	});

	it('rejects a salary range where min > max', async () => {
		const res = await gql(app, `mutation { createJob(input: ${jobInput(70, 50)}) { _id } }`, {}, companyToken);
		expect(res.errors[0].message).toBe(Message.INVALID_SALARY_RANGE);
	});

	it('a company posts a job', async () => {
		const res = await gql(
			app,
			`mutation { createJob(input: ${jobInput()}) { _id jobStatus jobVisaSponsor } }`,
			{},
			companyToken,
		);
		expect(res.errors).toBeUndefined();
		jobId = res.data.createJob._id;
		expect(res.data.createJob).toMatchObject({ jobStatus: 'ACTIVE', jobVisaSponsor: true });
	});

	it('search filters find (and exclude) the job', async () => {
		const total = async (search: string) => {
			const res = await gql(
				app,
				`{ getJobs(input: { page: 1, limit: 10, search: ${search} }) { metaCounter { total } } }`,
			);
			expect(res.errors).toBeUndefined();
			return res.data.getJobs.metaCounter[0]?.total ?? 0;
		};
		expect(
			await total(`{ skillList: [NESTJS], visaSponsor: true, myKoreanLevel: NONE, memberId: "${companyId}" }`),
		).toBe(1);
		expect(await total(`{ salaryRange: { start: 55, end: 80 }, memberId: "${companyId}" }`)).toBe(1); // overlaps 40-60
		expect(await total(`{ salaryRange: { start: 70, end: 90 }, memberId: "${companyId}" }`)).toBe(0);
		expect(await total(`{ locationList: [BUSAN], memberId: "${companyId}" }`)).toBe(0);
		expect(await total(`{ myExperience: 0, memberId: "${companyId}" }`)).toBe(0); // job needs 1 year
		expect(await total(`{ text: "nestjs", memberId: "${companyId}" }`)).toBe(1);
	});

	it('counts a view once per member', async () => {
		const q = `{ getJob(jobId: "${jobId}") { jobViews meApplied memberData { companyName memberPhone } } }`;
		await gql(app, q, {}, developerToken);
		const second = await gql(app, q, {}, developerToken);
		expect(second.data.getJob.jobViews).toBe(1);
		expect(second.data.getJob.meApplied).toBe(false);
		expect(second.data.getJob.memberData.companyName).toBe('Acme Korea');
	});

	it('saving a job toggles the like and shows in saved jobs', async () => {
		const res = await gql(
			app,
			`mutation { likeTargetJob(jobId: "${jobId}") { jobLikes meLiked { myFavorite } } }`,
			{},
			developerToken,
		);
		expect(res.data.likeTargetJob.jobLikes).toBe(1);
		expect(res.data.likeTargetJob.meLiked).toHaveLength(1);

		const saved = await gql(
			app,
			`{ getSavedJobs(input: { page: 1, limit: 10 }) { list { _id } metaCounter { total } } }`,
			{},
			developerToken,
		);
		expect(saved.data.getSavedJobs.list[0]._id).toBe(jobId);
	});

	it('a developer applies once', async () => {
		const q = `mutation { applyToJob(input: { jobId: "${jobId}", coverLetter: "I build NestJS and MongoDB APIs and would love to join." }) { _id applicationStatus } }`;
		const first = await gql(app, q, {}, developerToken);
		expect(first.data.applyToJob.applicationStatus).toBe('SUBMITTED');
		applicationId = first.data.applyToJob._id;

		const second = await gql(app, q, {}, developerToken);
		expect(second.errors[0].message).toBe(Message.ALREADY_APPLIED);

		const job = await gql(app, `{ getJob(jobId: "${jobId}") { jobApplications meApplied } }`, {}, developerToken);
		expect(job.data.getJob).toEqual({ jobApplications: 1, meApplied: true });
	});

	it('shows my match and rank only to developers', async () => {
		const q = `{ getJobMatch(jobId: "${jobId}") { applicants applied rank candidates score chance skills { skill mine rivalsWithSkill } } }`;
		const mine = await gql(app, q, {}, developerToken);
		expect(mine.data.getJobMatch).toMatchObject({ applicants: 1, applied: true, rank: 1, candidates: 1 });

		const company = await gql(app, q, {}, companyToken);
		expect(company.errors[0].message).toBe(Message.ONLY_SPECIFIC_ROLES_ALLOWED);
	});

	it('companies cannot apply', async () => {
		const res = await gql(
			app,
			`mutation { applyToJob(input: { jobId: "${jobId}", coverLetter: "Applying to my own job to test the rule." }) { _id } }`,
			{},
			companyToken,
		);
		expect(res.errors[0].message).toBe(Message.ONLY_SPECIFIC_ROLES_ALLOWED);
	});

	it('the company sees the application and moves it through the pipeline', async () => {
		const list = await gql(
			app,
			`{ getCompanyApplications(input: { page: 1, limit: 10, search: { jobId: "${jobId}" } }) { list { _id memberData { memberNick } } metaCounter { total } } }`,
			{},
			companyToken,
		);
		expect(list.data.getCompanyApplications.metaCounter[0].total).toBe(1);

		const move = (status: string) =>
			gql(
				app,
				`mutation { updateApplicationStatus(input: { _id: "${applicationId}", applicationStatus: ${status}, companyNote: "Strong NestJS skills" }) { applicationStatus } }`,
				{},
				companyToken,
			);
		expect((await move('HIRED')).errors[0].message).toBe(Message.STATUS_CHANGE_NOT_ALLOWED);
		expect((await move('REVIEWING')).data.updateApplicationStatus.applicationStatus).toBe('REVIEWING');
		expect((await move('INTERVIEW')).data.updateApplicationStatus.applicationStatus).toBe('INTERVIEW');
	});

	it('another company cannot touch the application', async () => {
		const other = await signup(nick('other'), 'COMPANY', ', companyName: "Other Co"');
		const res = await gql(
			app,
			`mutation { updateApplicationStatus(input: { _id: "${applicationId}", applicationStatus: OFFER }) { _id } }`,
			{},
			other.accessToken,
		);
		expect(res.errors[0].message).toBe(Message.NO_DATA_FOUND);
	});

	it('the developer sees progress but not the private company note', async () => {
		const res = await gql(
			app,
			`{ getMyApplications(input: { page: 1, limit: 10, search: {} }) { list { applicationStatus companyNote jobData { jobTitle } } } }`,
			{},
			developerToken,
		);
		expect(res.data.getMyApplications.list[0]).toMatchObject({ applicationStatus: 'INTERVIEW', companyNote: null });
	});

	it('notifications arrive and can be marked as read', async () => {
		const res = await gql(
			app,
			`{ getNotifications(input: { page: 1, limit: 10, search: {} }) { unreadCount list { notificationType } } }`,
			{},
			developerToken,
		);
		expect(res.data.getNotifications.unreadCount).toBe(2); // REVIEWING + INTERVIEW
		const read = await gql(app, `mutation { markAllNotificationsRead }`, {}, developerToken);
		expect(read.data.markAllNotificationsRead).toBe(2);

		const company = await gql(
			app,
			`{ getNotifications(input: { page: 1, limit: 10, search: {} }) { list { notificationType } } }`,
			{},
			companyToken,
		);
		const types = company.data.getNotifications.list.map((n: any) => n.notificationType);
		expect(types).toEqual(expect.arrayContaining(['APPLICATION', 'LIKE']));
	});

	it('the company dashboard counts applications per status', async () => {
		const res = await gql(
			app,
			`{ getApplicationStats(jobId: "${jobId}") { applicationStatus count } }`,
			{},
			companyToken,
		);
		const interview = res.data.getApplicationStats.find((s: any) => s.applicationStatus === 'INTERVIEW');
		expect(interview.count).toBe(1);
	});

	it('comments: create, list, and deleting twice subtracts once', async () => {
		const created = await gql(
			app,
			`mutation { createComment(input: { commentGroup: JOB, commentRefId: "${jobId}", commentContent: "Is relocation support included?" }) { _id } }`,
			{},
			developer2Token,
		);
		const commentId = created.data.createComment._id;
		const del = `mutation { updateComment(input: { _id: "${commentId}", commentStatus: DELETE }) { commentStatus } }`;
		expect((await gql(app, del, {}, developer2Token)).data.updateComment.commentStatus).toBe('DELETE');
		expect((await gql(app, del, {}, developer2Token)).errors[0].message).toBe(Message.UPDATE_FAILED);

		const job = await gql(app, `{ getJob(jobId: "${jobId}") { jobComments } }`);
		expect(job.data.getJob.jobComments).toBe(0);
	});

	it('community: post and like an article', async () => {
		const created = await gql(
			app,
			`mutation { createBoardArticle(input: { articleCategory: LIFE_IN_KOREA, articleTitle: "E-7 visa tips", articleContent: "What documents did you need for your E-7 visa?" }) { _id } }`,
			{},
			developerToken,
		);
		const articleId = created.data.createBoardArticle._id;
		const liked = await gql(
			app,
			`mutation { likeTargetBoardArticle(articleId: "${articleId}") { articleLikes } }`,
			{},
			developer2Token,
		);
		expect(liked.data.likeTargetBoardArticle.articleLikes).toBe(1);

		const list = await gql(
			app,
			`{ getBoardArticles(input: { page: 1, limit: 10, search: { articleCategory: LIFE_IN_KOREA, text: "e-7" } }) { metaCounter { total } } }`,
		);
		expect(list.data.getBoardArticles.metaCounter[0].total).toBe(1);
	});

	it('follow: no duplicates, no self-follow, counters stay right', async () => {
		const follow = `mutation { subscribe(memberId: "${companyId}") { _id } }`;
		expect((await gql(app, follow, {}, developerToken)).errors).toBeUndefined();
		expect((await gql(app, follow, {}, developerToken)).errors[0].message).toContain('already follow');
		expect(
			(await gql(app, `mutation { subscribe(memberId: "${developerId}") { _id } }`, {}, developerToken)).errors[0]
				.message,
		).toBe(Message.SELF_SUBSCRIPTION_DENIED);

		const company = await gql(
			app,
			`{ getMember(memberId: "${companyId}") { memberFollowers meFollowed { myFollowing } } }`,
			{},
			developerToken,
		);
		expect(company.data.getMember.memberFollowers).toBe(1);
		expect(company.data.getMember.meFollowed).toHaveLength(1);
	});

	it('admin: batch ranks jobs', async () => {
		const admin = await signup(nick('admin'), 'DEVELOPER');
		const members = app.get<Model<any>>(getModelToken('Member'));
		await members.updateOne({ _id: admin._id }, { memberType: 'ADMIN' }); // admins are made in the database
		adminToken = admin.accessToken; // role is read from the database, so the old token now acts as ADMIN

		const res = await gql(app, `mutation { runBatchByAdmin { rankedJobs rankedMembers } }`, {}, adminToken);
		expect(res.errors).toBeUndefined();
		expect(res.data.runBatchByAdmin.rankedJobs).toBeGreaterThanOrEqual(1);

		const job = await gql(app, `{ getJob(jobId: "${jobId}") { jobRank } }`);
		// 1 view + 1 like x2 + 0 comments + 1 application x5
		expect(job.data.getJob.jobRank).toBe(8);
	});

	it('closing a job stops new applications and hides it from search', async () => {
		await gql(
			app,
			`mutation { updateJob(input: { _id: "${jobId}", jobStatus: CLOSED }) { jobStatus } }`,
			{},
			companyToken,
		);
		const apply = await gql(
			app,
			`mutation { applyToJob(input: { jobId: "${jobId}", coverLetter: "Hoping this one is still open for me." }) { _id } }`,
			{},
			developer2Token,
		);
		expect(apply.errors[0].message).toBe(Message.JOB_NOT_OPEN);

		const search = await gql(
			app,
			`{ getJobs(input: { page: 1, limit: 10, search: { memberId: "${companyId}" } }) { list { _id } } }`,
		);
		expect(search.data.getJobs.list).toHaveLength(0);
	});

	it('admin: edits a profile, but cannot freeze or block themselves, or change roles', async () => {
		const edited = await gql(
			app,
			`mutation { updateMemberByAdmin(input: { _id: "${developerId}", memberTitle: "Platform Engineer" }) { memberTitle memberStatus } }`,
			{},
			adminToken,
		);
		expect(edited.data.updateMemberByAdmin).toEqual({ memberTitle: 'Platform Engineer', memberStatus: 'ACTIVE' });

		const me = await gql(app, `{ getMyProfile { _id } }`, {}, adminToken);
		for (const change of ['memberStatus: BLOCK', 'memberStatus: FREEZE, freezePeriod: ONE_WEEK']) {
			const res = await gql(
				app,
				`mutation { updateMemberByAdmin(input: { _id: "${me.data.getMyProfile._id}", ${change} }) { _id } }`,
				{},
				adminToken,
			);
			expect(res.errors[0].message).toBe(Message.NOT_ALLOWED_REQUEST);
		}

		const promote = await gql(
			app,
			`mutation { updateMemberByAdmin(input: { _id: "${developerId}", memberType: ADMIN }) { _id } }`,
			{},
			adminToken,
		);
		expect(promote.errors).toBeDefined(); // the API has no way to make a second admin
	});

	it('admin: a freeze needs a period, locks the member out, and ends by itself', async () => {
		const freeze = (extra: string) =>
			gql(
				app,
				`mutation { updateMemberByAdmin(input: { _id: "${developerId}", memberStatus: FREEZE ${extra} }) { memberStatus memberFrozenUntil } }`,
				{},
				adminToken,
			);
		expect((await freeze('')).errors[0].message).toBe(Message.FREEZE_PERIOD_REQUIRED);

		const frozen = (await freeze(', freezePeriod: ONE_WEEK')).data.updateMemberByAdmin;
		expect(frozen.memberStatus).toBe('FREEZE');
		const days = (new Date(frozen.memberFrozenUntil).getTime() - Date.now()) / 86400000;
		expect(days).toBeCloseTo(7, 2);

		const locked = await gql(app, `{ getMyProfile { _id } }`, {}, developerToken);
		expect(locked.errors[0].message).toMatch(/frozen until \d{4}-\d{2}-\d{2}/);
		const hidden = await gql(app, `{ getMember(memberId: "${developerId}") { _id } }`);
		expect(hidden.errors[0].message).toBe(Message.NO_DATA_FOUND);

		// the week is over: the member can simply use the site again
		const members = app.get<Model<any>>(getModelToken('Member'));
		await members.updateOne({ _id: developerId }, { memberFrozenUntil: new Date(Date.now() - 1000) });
		const back = await gql(app, `{ getMyProfile { memberStatus memberFrozenUntil } }`, {}, developerToken);
		expect(back.data.getMyProfile).toEqual({ memberStatus: 'ACTIVE', memberFrozenUntil: null });

		// the scheduler lifts it too, for members who have not come back yet
		await freeze(', freezePeriod: THREE_MONTHS');
		await members.updateOne({ _id: developerId }, { memberFrozenUntil: new Date(Date.now() - 1000) });
		await gql(app, `mutation { runBatchByAdmin { closedJobs } }`, {}, adminToken);
		const visible = await gql(app, `{ getMember(memberId: "${developerId}") { memberStatus } }`);
		expect(visible.data.getMember.memberStatus).toBe('ACTIVE');
	});

	it('admin: blocking a company hides its jobs, unblocking brings them back', async () => {
		const count = async () => {
			const res = await gql(
				app,
				`{ getJobs(input: { page: 1, limit: 10, search: { memberId: "${companyId}" } }) { list { _id } } }`,
			);
			return res.data.getJobs.list.length;
		};
		const setStatus = (status: string) =>
			gql(
				app,
				`mutation { updateMemberByAdmin(input: { _id: "${companyId}", memberStatus: ${status} }) { _id } }`,
				{},
				adminToken,
			);
		await gql(
			app,
			`mutation { updateJobByAdmin(input: { _id: "${jobId}", jobStatus: ACTIVE }) { _id } }`,
			{},
			adminToken,
		);
		expect(await count()).toBe(1);
		await setStatus('BLOCK');
		expect(await count()).toBe(0);
		await setStatus('ACTIVE');
		expect(await count()).toBe(1);
	});

	it('a blocked member is locked out at once, even with a valid token', async () => {
		await gql(
			app,
			`mutation { updateMemberByAdmin(input: { _id: "${developerId}", memberStatus: BLOCK }) { memberStatus } }`,
			{},
			adminToken,
		);
		const res = await gql(app, `{ getMyProfile { _id } }`, {}, developerToken);
		expect(res.errors[0].message).toBe(Message.BLOCKED_USER);
	});

	function jobInput(min = 40, max = 60) {
		return `{ jobType: FULL_TIME, jobCategory: BACKEND, jobLevel: JUNIOR, jobLocation: SEOUL, jobWorkMode: HYBRID,
			jobTitle: "Junior NestJS Backend Engineer", jobDesc: "Build GraphQL APIs with NestJS and MongoDB for our hiring platform.",
			jobSkills: [NESTJS, MONGODB, TYPESCRIPT], jobBenefits: ["Relocation support", "Korean classes"],
			jobSalaryMin: ${min}, jobSalaryMax: ${max}, jobExperienceMin: 1, jobKoreanLevel: NONE, jobVisaSponsor: true,
			jobDeadline: "${future}" }`;
	}
});
