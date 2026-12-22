import { ApplicationStatus, COMPANY_STATUS_FLOW, WITHDRAWABLE_STATUSES } from '../../libs/enums/application.enum';

/** Can a company move an application from `current` to `next`? */
export const canCompanyMove = (current: ApplicationStatus, next: ApplicationStatus): boolean =>
	COMPANY_STATUS_FLOW[current]?.includes(next) ?? false;

/** Can the developer still withdraw? */
export const canWithdraw = (current: ApplicationStatus): boolean => WITHDRAWABLE_STATUSES.includes(current);

/** Human text for the applicant's notification */
export const statusMessage = (status: ApplicationStatus, jobTitle: string): string => {
	switch (status) {
		case ApplicationStatus.REVIEWING:
			return `Your application for "${jobTitle}" is being reviewed`;
		case ApplicationStatus.INTERVIEW:
			return `You are invited to an interview for "${jobTitle}"`;
		case ApplicationStatus.OFFER:
			return `You received an offer for "${jobTitle}"`;
		case ApplicationStatus.HIRED:
			return `Congratulations! You were hired for "${jobTitle}"`;
		case ApplicationStatus.REJECTED:
			return `Your application for "${jobTitle}" was not successful`;
		default:
			return `Your application for "${jobTitle}" was updated`;
	}
};
