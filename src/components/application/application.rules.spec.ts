import { ApplicationStatus as S } from '../../libs/enums/application.enum';
import { canCompanyMove, canWithdraw, statusMessage } from './application.rules';

describe('application rules', () => {
	it('allows the normal hiring path', () => {
		expect(canCompanyMove(S.SUBMITTED, S.REVIEWING)).toBe(true);
		expect(canCompanyMove(S.REVIEWING, S.INTERVIEW)).toBe(true);
		expect(canCompanyMove(S.INTERVIEW, S.OFFER)).toBe(true);
		expect(canCompanyMove(S.OFFER, S.HIRED)).toBe(true);
	});

	it('allows rejecting at any open step', () => {
		[S.SUBMITTED, S.REVIEWING, S.INTERVIEW, S.OFFER].forEach((from) =>
			expect(canCompanyMove(from, S.REJECTED)).toBe(true),
		);
	});

	it('blocks skipping steps and going backwards', () => {
		expect(canCompanyMove(S.SUBMITTED, S.HIRED)).toBe(false);
		expect(canCompanyMove(S.SUBMITTED, S.OFFER)).toBe(false);
		expect(canCompanyMove(S.INTERVIEW, S.REVIEWING)).toBe(false);
	});

	it('final statuses cannot change', () => {
		[S.HIRED, S.REJECTED, S.WITHDRAWN].forEach((from) =>
			Object.values(S).forEach((to) => expect(canCompanyMove(from, to)).toBe(false)),
		);
	});

	it('a company can never set WITHDRAWN', () => {
		Object.values(S).forEach((from) => expect(canCompanyMove(from, S.WITHDRAWN)).toBe(false));
	});

	it('developers can withdraw only while the process is open', () => {
		expect(canWithdraw(S.SUBMITTED)).toBe(true);
		expect(canWithdraw(S.OFFER)).toBe(true);
		expect(canWithdraw(S.HIRED)).toBe(false);
		expect(canWithdraw(S.REJECTED)).toBe(false);
		expect(canWithdraw(S.WITHDRAWN)).toBe(false);
	});

	it('writes a clear message for the applicant', () => {
		expect(statusMessage(S.INTERVIEW, 'Backend Engineer')).toBe(
			'You are invited to an interview for "Backend Engineer"',
		);
	});
});
