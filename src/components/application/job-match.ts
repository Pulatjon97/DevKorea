import { KOREAN_LEVEL_ORDER, KoreanLevel } from '../../libs/enums/member.enum';
import { ChanceLevel } from '../../libs/enums/application.enum';
import { TechStack } from '../../libs/enums/skill.enum';

/** What a job asks for (a Job document fits) */
export interface MatchJob {
	jobSkills: TechStack[];
	jobExperienceMin?: number;
	jobKoreanLevel?: KoreanLevel;
	jobVisaSponsor?: boolean;
}

/** What a developer offers (a Member document fits) */
export interface MatchProfile {
	memberSkills?: TechStack[];
	memberSkillLevels?: { skill: TechStack; level: number }[];
	memberExperience?: number;
	memberKoreanLevel?: KoreanLevel;
	memberNeedsVisa?: boolean;
}

/** How much each part counts; together 100 */
export const MATCH_WEIGHTS = { skills: 55, experience: 25, korean: 20 };

/** Needs a visa, but the company does not sponsor one: the score can never be higher than this */
export const NO_VISA_MAX_SCORE = 30;

/** With fewer rivals than this, averages and skill counts would describe one person, so they stay hidden */
export const MIN_RIVALS_FOR_DETAILS = 3;

export interface ProfileScore {
	score: number;
	skillScore: number;
	experienceScore: number;
	koreanScore: number;
	visaOk: boolean;
}

/** 0 = not in the profile, 0.8 = knows it at 80%. Without a level (older profiles) a listed skill counts fully. */
export const skillLevel = (profile: MatchProfile, skill: TechStack): number => {
	if (!profile.memberSkills?.includes(skill)) return 0;
	return (profile.memberSkillLevels?.find((l) => l.skill === skill)?.level ?? 100) / 100;
};

/** Each part is 0-100; `score` is their weighted sum. The same rules are used for every candidate. */
export const scoreProfile = (job: MatchJob, profile: MatchProfile): ProfileScore => {
	const wanted = job.jobSkills ?? [];
	const skills = wanted.length ? wanted.reduce((sum, s) => sum + skillLevel(profile, s), 0) / wanted.length : 1;

	const years = job.jobExperienceMin ?? 0;
	const experience = years > 0 ? Math.min(1, (profile.memberExperience ?? 0) / years) : 1;

	// every missing Korean level costs half: 1 level short = 50%, 2 levels = 25% ...
	const need = KOREAN_LEVEL_ORDER.indexOf(job.jobKoreanLevel ?? KoreanLevel.NONE);
	const have = KOREAN_LEVEL_ORDER.indexOf(profile.memberKoreanLevel ?? KoreanLevel.NONE);
	const korean = have >= need ? 1 : 0.5 ** (need - have);

	const visaOk = !profile.memberNeedsVisa || !!job.jobVisaSponsor;
	const total = Math.round(
		skills * MATCH_WEIGHTS.skills + experience * MATCH_WEIGHTS.experience + korean * MATCH_WEIGHTS.korean,
	);

	return {
		score: visaOk ? total : Math.min(total, NO_VISA_MAX_SCORE),
		skillScore: Math.round(skills * 100),
		experienceScore: Math.round(experience * 100),
		koreanScore: Math.round(korean * 100),
		visaOk,
	};
};

/**
 * Estimated chance in %, for one open position:
 *   how well I fit  x  my share among all candidates (a stronger profile takes a bigger share).
 * Rounded to 5 and never above 90, because profiles do not show cover letters or interviews.
 */
export const estimateChance = (myScore: number, rivalScores: number[]): number => {
	const strength = (score: number) => (score / 100) ** 3;
	const mine = strength(myScore);
	if (mine === 0) return 0;
	const share = mine / (mine + rivalScores.reduce((sum, s) => sum + strength(s), 0));
	return Math.min(90, Math.round(((myScore / 100) * share * 100) / 5) * 5);
};

export const chanceLevel = (chance: number): ChanceLevel => {
	if (chance >= 45) return ChanceLevel.HIGH;
	if (chance >= 20) return ChanceLevel.MEDIUM;
	return ChanceLevel.LOW;
};

/** One applicant against the job post, for the company that owns the job */
export const matchApplicant = (job: MatchJob, profile: MatchProfile) => {
	const known = new Set(profile.memberSkills ?? []);
	const wanted = job.jobSkills ?? [];
	return {
		...scoreProfile(job, profile),
		matchedSkills: wanted.filter((s) => known.has(s)),
		missingSkills: wanted.filter((s) => !known.has(s)),
	};
};

const average = (numbers: number[]): number =>
	numbers.length ? Math.round(numbers.reduce((a, b) => a + b, 0) / numbers.length) : 0;

/** All applicants of one job together: how many of them have each required skill? */
export const summarizeApplicants = (job: MatchJob, profiles: MatchProfile[]) => {
	const matches = profiles.map((p) => matchApplicant(job, p));
	return {
		applicants: profiles.length,
		averageScore: average(matches.map((m) => m.score)),
		averageSkillScore: average(matches.map((m) => m.skillScore)),
		withAllSkills: matches.filter((m) => m.missingSkills.length === 0).length,
		skills: (job.jobSkills ?? []).map((skill) => {
			const count = matches.filter((m) => m.matchedSkills.includes(skill)).length;
			return { skill, count, percent: profiles.length ? Math.round((count / profiles.length) * 100) : 0 };
		}),
	};
};

/** Compares one developer with the other candidates. Only totals come out, never who the others are. */
export const compareCandidates = (job: MatchJob, me: MatchProfile, rivals: MatchProfile[]) => {
	const mine = scoreProfile(job, me);
	const others = rivals.map((r) => matchApplicant(job, r)).sort((a, b) => b.score - a.score);
	const scores = others.map((o) => o.score);
	const chance = estimateChance(mine.score, scores);
	const showDetails = rivals.length >= MIN_RIVALS_FOR_DETAILS;

	return {
		...mine,
		rank: 1 + scores.filter((s) => s > mine.score).length,
		candidates: rivals.length + 1,
		chance,
		chanceLevel: chanceLevel(chance),
		averageScore: showDetails ? average(scores) : null,
		// best first, numbers only
		rivals: showDetails
			? others.map((o) => ({ score: o.score, skillScore: o.skillScore, skillsKnown: o.matchedSkills.length }))
			: null,
		skills: (job.jobSkills ?? []).map((skill) => ({
			skill,
			mine: (me.memberSkills ?? []).includes(skill),
			rivalsWithSkill: showDetails ? rivals.filter((r) => r.memberSkills?.includes(skill)).length : null,
		})),
	};
};
