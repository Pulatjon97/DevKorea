/**
 * Fills the development database with demo data so the API is fun to explore.
 *   npm run seed
 * Creates 4 companies, 5 developers, 12 jobs, applications, community posts and comments.
 * Every demo account uses the password: devkorea123
 * Runs once: if the demo data already exists it stops without changing anything.
 */
import { NestFactory } from '@nestjs/core';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { AppModule } from '../src/app.module';
import { MemberService } from '../src/components/member/member.service';
import { JobService } from '../src/components/job/job.service';
import { BoardArticleService } from '../src/components/board-article/board-article.service';
import { Member } from '../src/libs/dto/member/member';
import { CompanySize, KoreanLevel, MemberType } from '../src/libs/enums/member.enum';
import { JobCategory, JobLevel, JobLocation, JobType, WorkMode } from '../src/libs/enums/job.enum';
import { TechStack as S } from '../src/libs/enums/skill.enum';
import { BoardArticleCategory } from '../src/libs/enums/board-article.enum';

const PASSWORD = 'devkorea123';
const days = (n: number) => new Date(Date.now() + n * 24 * 3600 * 1000);

const companies = [
	{
		nick: 'hanriver_tech',
		name: 'Han River Tech',
		size: CompanySize.MEDIUM,
		industry: 'Fintech',
		location: JobLocation.SEOUL,
	},
	{
		nick: 'pangyo_games',
		name: 'Pangyo Games',
		size: CompanySize.LARGE,
		industry: 'Gaming',
		location: JobLocation.PANGYO,
	},
	{
		nick: 'busan_logistics',
		name: 'Busan Smart Logistics',
		size: CompanySize.SMALL,
		industry: 'Logistics',
		location: JobLocation.BUSAN,
	},
	{ nick: 'kimchi_ai', name: 'Kimchi AI Labs', size: CompanySize.STARTUP, industry: 'AI', location: JobLocation.SEOUL },
];

const developers = [
	{
		nick: 'aziz_dev',
		title: 'Backend Developer',
		skills: [S.NESTJS, S.NODEJS, S.MONGODB, S.TYPESCRIPT],
		exp: 2,
		korean: KoreanLevel.BASIC,
		visa: true,
	},
	{
		nick: 'sarah_fe',
		title: 'Frontend Engineer',
		skills: [S.REACT, S.NEXTJS, S.TYPESCRIPT],
		exp: 4,
		korean: KoreanLevel.NONE,
		visa: true,
	},
	{
		nick: 'minh_mobile',
		title: 'Mobile Developer',
		skills: [S.FLUTTER, S.KOTLIN, S.SWIFT],
		exp: 3,
		korean: KoreanLevel.CONVERSATIONAL,
		visa: true,
	},
	{
		nick: 'lena_data',
		title: 'Data Engineer',
		skills: [S.PYTHON, S.AWS, S.POSTGRESQL],
		exp: 5,
		korean: KoreanLevel.BASIC,
		visa: false,
	},
	{
		nick: 'jun_devops',
		title: 'DevOps Engineer',
		skills: [S.DOCKER, S.KUBERNETES, S.AWS, S.GO],
		exp: 6,
		korean: KoreanLevel.NATIVE,
		visa: false,
	},
];

const jobs = [
	{
		c: 0,
		title: 'Junior NestJS Backend Engineer',
		cat: JobCategory.BACKEND,
		lvl: JobLevel.JUNIOR,
		skills: [S.NESTJS, S.MONGODB, S.TYPESCRIPT],
		sal: [40, 55],
		exp: 1,
		kr: KoreanLevel.NONE,
		visa: true,
		mode: WorkMode.HYBRID,
	},
	{
		c: 0,
		title: 'Senior Java Spring Developer',
		cat: JobCategory.BACKEND,
		lvl: JobLevel.SENIOR,
		skills: [S.JAVA, S.SPRING, S.MYSQL],
		sal: [80, 110],
		exp: 7,
		kr: KoreanLevel.BUSINESS,
		visa: false,
		mode: WorkMode.ONSITE,
	},
	{
		c: 0,
		title: 'React Frontend Engineer (English team)',
		cat: JobCategory.FRONTEND,
		lvl: JobLevel.MIDDLE,
		skills: [S.REACT, S.TYPESCRIPT, S.GRAPHQL],
		sal: [55, 75],
		exp: 3,
		kr: KoreanLevel.NONE,
		visa: true,
		mode: WorkMode.HYBRID,
	},
	{
		c: 1,
		title: 'Unity Game Client Programmer',
		cat: JobCategory.GAME,
		lvl: JobLevel.MIDDLE,
		skills: [S.UNITY, S.CSHARP],
		sal: [60, 85],
		exp: 3,
		kr: KoreanLevel.CONVERSATIONAL,
		visa: true,
		mode: WorkMode.ONSITE,
	},
	{
		c: 1,
		title: 'Game Server Engineer (Go)',
		cat: JobCategory.BACKEND,
		lvl: JobLevel.SENIOR,
		skills: [S.GO, S.REDIS, S.KUBERNETES],
		sal: [90, 130],
		exp: 5,
		kr: KoreanLevel.BASIC,
		visa: true,
		mode: WorkMode.ONSITE,
	},
	{
		c: 1,
		title: 'QA Automation Intern',
		cat: JobCategory.QA,
		lvl: JobLevel.INTERN,
		skills: [S.PYTHON],
		sal: [28, 32],
		exp: 0,
		kr: KoreanLevel.BASIC,
		visa: false,
		mode: WorkMode.ONSITE,
		type: JobType.INTERNSHIP,
	},
	{
		c: 2,
		title: 'Flutter Mobile Developer',
		cat: JobCategory.MOBILE,
		lvl: JobLevel.JUNIOR,
		skills: [S.FLUTTER, S.KOTLIN],
		sal: [38, 50],
		exp: 1,
		kr: KoreanLevel.CONVERSATIONAL,
		visa: true,
		mode: WorkMode.HYBRID,
	},
	{
		c: 2,
		title: 'DevOps Engineer (AWS)',
		cat: JobCategory.DEVOPS,
		lvl: JobLevel.MIDDLE,
		skills: [S.AWS, S.DOCKER, S.KUBERNETES],
		sal: [60, 80],
		exp: 3,
		kr: KoreanLevel.BASIC,
		visa: true,
		mode: WorkMode.REMOTE,
	},
	{
		c: 3,
		title: 'Machine Learning Engineer (LLM)',
		cat: JobCategory.AI_ML,
		lvl: JobLevel.SENIOR,
		skills: [S.PYTHON, S.PYTORCH],
		sal: [100, 150],
		exp: 4,
		kr: KoreanLevel.NONE,
		visa: true,
		mode: WorkMode.REMOTE,
	},
	{
		c: 3,
		title: 'Full-Stack Developer (Next.js + FastAPI)',
		cat: JobCategory.FULLSTACK,
		lvl: JobLevel.MIDDLE,
		skills: [S.NEXTJS, S.FASTAPI, S.POSTGRESQL],
		sal: [60, 85],
		exp: 2,
		kr: KoreanLevel.NONE,
		visa: true,
		mode: WorkMode.HYBRID,
	},
	{
		c: 3,
		title: 'Data Engineer',
		cat: JobCategory.DATA,
		lvl: JobLevel.MIDDLE,
		skills: [S.PYTHON, S.AWS, S.POSTGRESQL],
		sal: [65, 90],
		exp: 3,
		kr: KoreanLevel.BASIC,
		visa: false,
		mode: WorkMode.HYBRID,
	},
	{
		c: 0,
		title: 'Security Engineer',
		cat: JobCategory.SECURITY,
		lvl: JobLevel.SENIOR,
		skills: [S.AWS, S.GO],
		sal: [90, 120],
		exp: 6,
		kr: KoreanLevel.BUSINESS,
		visa: false,
		mode: WorkMode.ONSITE,
	},
];

const posts = [
	{
		cat: BoardArticleCategory.LIFE_IN_KOREA,
		title: 'How long did your E-7 visa take?',
		content: 'I got an offer in Pangyo. How long did immigration take for you, and which documents did they ask for?',
	},
	{
		cat: BoardArticleCategory.CAREER,
		title: 'Salary ranges for backend devs in Seoul (2026)',
		content: 'Sharing what I saw in interviews this year: juniors 40-55M KRW, mid-level 60-85M KRW. What about you?',
	},
	{
		cat: BoardArticleCategory.QNA,
		title: 'NestJS + MongoDB: aggregate or populate?',
		content: 'For list pages with filters and paging, do you use $facet aggregations or populate()?',
	},
	{
		cat: BoardArticleCategory.CAREER,
		title: 'English-only companies in Korea',
		content: 'Let us collect companies where the team works in English. I will start: several AI startups in Gangnam.',
	},
];

(async () => {
	const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
	const memberService = app.get(MemberService);
	const jobService = app.get(JobService);
	const articleService = app.get(BoardArticleService);
	const memberModel = app.get<Model<Member>>(getModelToken('Member'));

	if (await memberModel.exists({ memberNick: companies[0].nick })) {
		console.log('Demo data already exists, nothing to do.');
		await app.close();
		process.exit(0);
	}

	const ensureMember = async (nick: string, type: MemberType, companyName?: string): Promise<Member> => {
		const existing = await memberModel.findOne({ memberNick: nick }).lean().exec();
		if (existing) return existing as Member;
		const phone = `010-${String(Math.floor(Math.random() * 9000) + 1000)}-${String(Math.floor(Math.random() * 9000) + 1000)}`;
		return await memberService.signup({
			memberNick: nick,
			memberPassword: PASSWORD,
			memberPhone: phone,
			memberType: type,
			companyName,
		});
	};

	const companyDocs: Member[] = [];
	for (const c of companies) {
		const m = await ensureMember(c.nick, MemberType.COMPANY, c.name);
		await memberModel.updateOne(
			{ _id: m._id },
			{
				companySize: c.size,
				companyIndustry: c.industry,
				memberLocation: c.location,
				memberDesc: `${c.name} is hiring international developers.`,
			},
		);
		companyDocs.push(m);
	}

	const developerDocs: Member[] = [];
	for (const d of developers) {
		const m = await ensureMember(d.nick, MemberType.DEVELOPER);
		await memberModel.updateOne(
			{ _id: m._id },
			{
				memberTitle: d.title,
				memberSkills: d.skills,
				memberExperience: d.exp,
				memberKoreanLevel: d.korean,
				memberNeedsVisa: d.visa,
				memberOpenToWork: true,
				memberLocation: JobLocation.SEOUL,
			},
		);
		developerDocs.push(m);
	}

	let createdJobs = 0;
	const jobIds = [];
	for (const j of jobs) {
		const company = companyDocs[j.c];
		const skills = j.skills.filter(Boolean);
		const job = await jobService.createJob(company._id, {
			jobType: j.type ?? JobType.FULL_TIME,
			jobCategory: j.cat,
			jobLevel: j.lvl,
			jobLocation: companies[j.c].location,
			jobWorkMode: j.mode,
			jobTitle: j.title,
			jobDesc: `${companies[j.c].name} is looking for a ${j.title}. You will work with ${skills.join(', ')} on products used across Korea.`,
			jobSkills: skills,
			jobBenefits: j.visa
				? ['E-7 visa sponsorship', 'Relocation support', 'Korean classes']
				: ['Flexible hours', 'Meal allowance'],
			jobSalaryMin: j.sal[0],
			jobSalaryMax: j.sal[1],
			jobExperienceMin: j.exp,
			jobKoreanLevel: j.kr,
			jobVisaSponsor: j.visa,
			jobDeadline: days(30 + createdJobs * 5),
		});
		jobIds.push(job._id);
		createdJobs++;
	}

	for (const [i, p] of posts.entries()) {
		await articleService.createBoardArticle(developerDocs[i % developerDocs.length]._id, {
			articleCategory: p.cat,
			articleTitle: p.title,
			articleContent: p.content,
		});
	}

	// a few views and saves so rankings are not all zero
	for (const dev of developerDocs) {
		for (const jobId of jobIds.slice(0, 6)) await jobService.getJob(dev._id, jobId);
		await jobService.likeTargetJob(dev._id, jobIds[0]);
	}

	console.log(
		`Seed done: ${companyDocs.length} companies, ${developerDocs.length} developers, ${createdJobs} jobs, ${posts.length} posts.`,
	);
	console.log(`Login with any demo nick (e.g. "aziz_dev" or "hanriver_tech") and password "${PASSWORD}".`);
	await app.close();
	process.exit(0);
})().catch((err) => {
	console.error(err);
	process.exit(1);
});
