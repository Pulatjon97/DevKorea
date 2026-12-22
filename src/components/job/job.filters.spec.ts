import { buildJobsMatch } from './job.filters';
import { JobCategory, JobStatus } from '../../libs/enums/job.enum';
import { KoreanLevel } from '../../libs/enums/member.enum';
import { TechStack } from '../../libs/enums/skill.enum';

describe('buildJobsMatch', () => {
	const now = new Date('2026-12-22T00:00:00Z');

	it('shows only ACTIVE jobs whose deadline has not passed', () => {
		const match = buildJobsMatch({}, now);
		expect(match.jobStatus).toBe(JobStatus.ACTIVE);
		expect(match.$or).toEqual([
			{ jobDeadline: { $exists: false } },
			{ jobDeadline: null },
			{ jobDeadline: { $gte: now } },
		]);
	});

	it('uses overlap logic for salary ranges', () => {
		const match = buildJobsMatch({ salaryRange: { start: 40, end: 60 } }, now);
		// a 30-45 job overlaps 40-60; a 61-80 job does not
		expect(match.jobSalaryMin).toEqual({ $lte: 60 });
		expect(match.jobSalaryMax).toEqual({ $gte: 40 });
	});

	it('keeps jobs that need the same or a lower Korean level', () => {
		const match = buildJobsMatch({ myKoreanLevel: KoreanLevel.CONVERSATIONAL }, now);
		expect(match.jobKoreanLevel).toEqual({
			$in: [KoreanLevel.NONE, KoreanLevel.BASIC, KoreanLevel.CONVERSATIONAL],
		});
	});

	it('an English-only developer sees only NONE jobs', () => {
		const match = buildJobsMatch({ myKoreanLevel: KoreanLevel.NONE }, now);
		expect(match.jobKoreanLevel).toEqual({ $in: [KoreanLevel.NONE] });
	});

	it('filters by skills, categories, visa sponsorship and experience', () => {
		const match = buildJobsMatch(
			{
				skillList: [TechStack.NESTJS, TechStack.MONGODB],
				categoryList: [JobCategory.BACKEND],
				visaSponsor: true,
				myExperience: 2,
			},
			now,
		);
		expect(match.jobSkills).toEqual({ $in: [TechStack.NESTJS, TechStack.MONGODB] });
		expect(match.jobCategory).toEqual({ $in: [JobCategory.BACKEND] });
		expect(match.jobVisaSponsor).toBe(true);
		expect(match.jobExperienceMin).toEqual({ $lte: 2 });
	});

	it('visaSponsor: false means "do not filter", not "only non-sponsors"', () => {
		expect(buildJobsMatch({ visaSponsor: false }, now).jobVisaSponsor).toBeUndefined();
	});

	it('escapes regex characters in the text search', () => {
		const match = buildJobsMatch({ text: 'C++ (Senior)' }, now);
		expect(match.jobTitle.$regex.test('Senior C++ (Senior) Engineer')).toBe(true);
		expect(match.jobTitle.$regex.source).toBe('C\\+\\+ \\(Senior\\)');
	});

	it('ignores empty lists', () => {
		const match = buildJobsMatch({ skillList: [], locationList: [] }, now);
		expect(match.jobSkills).toBeUndefined();
		expect(match.jobLocation).toBeUndefined();
	});

	it('rejects an invalid company id', () => {
		expect(() => buildJobsMatch({ memberId: 'not-an-id' as any }, now)).toThrow('Invalid id format!');
	});
});
