import { KoreanLevel } from '../../libs/enums/member.enum';
import { ChanceLevel } from '../../libs/enums/application.enum';
import { TechStack } from '../../libs/enums/skill.enum';
import {
	MATCH_WEIGHTS,
	NO_VISA_MAX_SCORE,
	compareCandidates,
	estimateChance,
	matchApplicant,
	scoreProfile,
	summarizeApplicants,
} from './job-match';

const job = {
	jobSkills: [TechStack.NESTJS, TechStack.MONGODB, TechStack.TYPESCRIPT, TechStack.DOCKER],
	jobExperienceMin: 4,
	jobKoreanLevel: KoreanLevel.CONVERSATIONAL,
	jobVisaSponsor: false,
};
const perfect = { memberSkills: job.jobSkills, memberExperience: 5, memberKoreanLevel: KoreanLevel.BUSINESS };
const half = {
	memberSkills: [TechStack.NESTJS, TechStack.MONGODB, TechStack.REACT],
	memberExperience: 2,
	memberKoreanLevel: KoreanLevel.BASIC,
};

describe('scoreProfile', () => {
	it('weights add up to 100', () => {
		expect(MATCH_WEIGHTS.skills + MATCH_WEIGHTS.experience + MATCH_WEIGHTS.korean).toBe(100);
	});

	it('gives 100 when everything fits; extra years and Korean do not go over', () => {
		expect(scoreProfile(job, perfect)).toEqual({
			score: 100,
			skillScore: 100,
			experienceScore: 100,
			koreanScore: 100,
			visaOk: true,
		});
	});

	it('scores half of the skills, half of the years and one Korean level short as 50 each', () => {
		expect(scoreProfile(job, half)).toMatchObject({ score: 50, skillScore: 50, experienceScore: 50, koreanScore: 50 });
	});

	it('uses the level of each skill; a skill without a level counts as 100%', () => {
		const profile = {
			...perfect,
			memberSkillLevels: [
				{ skill: TechStack.NESTJS, level: 80 },
				{ skill: TechStack.MONGODB, level: 40 },
				{ skill: TechStack.TYPESCRIPT, level: 60 },
			],
		};
		expect(scoreProfile(job, profile).skillScore).toBe(70); // (80 + 40 + 60 + 100) / 4
	});

	it('ignores the level of a skill that was removed from the profile', () => {
		const profile = { memberSkills: [TechStack.NESTJS], memberSkillLevels: [{ skill: TechStack.DOCKER, level: 90 }] };
		expect(scoreProfile(job, profile).skillScore).toBe(25);
	});

	it('an empty profile scores low but does not crash', () => {
		expect(scoreProfile(job, {})).toMatchObject({ skillScore: 0, experienceScore: 0, koreanScore: 25, score: 5 });
	});

	it('caps the score when the developer needs a visa and the company does not sponsor', () => {
		expect(scoreProfile(job, { ...perfect, memberNeedsVisa: true })).toMatchObject({
			score: NO_VISA_MAX_SCORE,
			visaOk: false,
		});
		expect(scoreProfile({ ...job, jobVisaSponsor: true }, { ...perfect, memberNeedsVisa: true }).score).toBe(100);
	});
});

describe('estimateChance', () => {
	it('is never above 90, even alone with a perfect profile', () => {
		expect(estimateChance(100, [])).toBe(90);
	});

	it('is 0 for a score of 0', () => {
		expect(estimateChance(0, [])).toBe(0);
		expect(estimateChance(0, [0, 0])).toBe(0);
	});

	it('is shared between equal candidates', () => {
		expect(estimateChance(100, [100])).toBe(50);
		expect(estimateChance(100, [100, 100, 100])).toBe(25);
	});

	it('goes down when a rival joins, less when the rival is weak', () => {
		const alone = estimateChance(80, []);
		const weakRival = estimateChance(80, [40]);
		const strongRival = estimateChance(80, [95]);
		expect(alone).toBeGreaterThan(weakRival);
		expect(weakRival).toBeGreaterThan(strongRival);
	});
});

describe('compareCandidates', () => {
	it('ranks me among the others; equal scores share the better rank', () => {
		expect(compareCandidates(job, half, [perfect, half, {}])).toMatchObject({ rank: 2, candidates: 4 });
		expect(compareCandidates(job, perfect, [half, {}])).toMatchObject({ rank: 1, candidates: 3 });
	});

	it('works for the first candidate', () => {
		expect(compareCandidates(job, perfect, [])).toMatchObject({
			rank: 1,
			candidates: 1,
			chance: 90,
			chanceLevel: ChanceLevel.HIGH,
			averageScore: null,
		});
	});

	it('hides averages and skill counts while there are fewer than 3 others', () => {
		const two = compareCandidates(job, perfect, [half, half]);
		expect(two.averageScore).toBeNull();
		expect(two.rivals).toBeNull();
		expect(two.skills.every((s) => s.rivalsWithSkill === null)).toBe(true);

		const three = compareCandidates(job, half, [perfect, half, {}]);
		expect(three.averageScore).toBe(52); // (100 + 50 + 5) / 3
		expect(three.rivals).toEqual([
			{ score: 100, skillScore: 100, skillsKnown: 4 },
			{ score: 50, skillScore: 50, skillsKnown: 2 },
			{ score: 5, skillScore: 0, skillsKnown: 0 },
		]);
		expect(three.skills).toEqual([
			{ skill: TechStack.NESTJS, mine: true, rivalsWithSkill: 2 },
			{ skill: TechStack.MONGODB, mine: true, rivalsWithSkill: 2 },
			{ skill: TechStack.TYPESCRIPT, mine: false, rivalsWithSkill: 1 },
			{ skill: TechStack.DOCKER, mine: false, rivalsWithSkill: 1 },
		]);
	});
});

describe('for the company', () => {
	it('matchApplicant lists the required skills the applicant has and misses', () => {
		expect(matchApplicant(job, half)).toMatchObject({
			skillScore: 50,
			matchedSkills: [TechStack.NESTJS, TechStack.MONGODB],
			missingSkills: [TechStack.TYPESCRIPT, TechStack.DOCKER],
		});
		expect(matchApplicant(job, perfect)).toMatchObject({ skillScore: 100, missingSkills: [] });
	});

	it('summarizeApplicants counts each required skill', () => {
		expect(summarizeApplicants(job, [perfect, half, {}])).toEqual({
			applicants: 3,
			averageScore: 52,
			averageSkillScore: 50,
			withAllSkills: 1,
			skills: [
				{ skill: TechStack.NESTJS, count: 2, percent: 67 },
				{ skill: TechStack.MONGODB, count: 2, percent: 67 },
				{ skill: TechStack.TYPESCRIPT, count: 1, percent: 33 },
				{ skill: TechStack.DOCKER, count: 1, percent: 33 },
			],
		});
	});

	it('works with no applicants', () => {
		expect(summarizeApplicants(job, [])).toMatchObject({ applicants: 0, averageScore: 0, withAllSkills: 0 });
	});
});
