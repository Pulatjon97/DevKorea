import { registerEnumType } from '@nestjs/graphql';

export enum ApplicationStatus {
	SUBMITTED = 'SUBMITTED',
	REVIEWING = 'REVIEWING',
	INTERVIEW = 'INTERVIEW',
	OFFER = 'OFFER',
	HIRED = 'HIRED',
	REJECTED = 'REJECTED',
	WITHDRAWN = 'WITHDRAWN',
}
registerEnumType(ApplicationStatus, { name: 'ApplicationStatus' });

/** Moves a COMPANY may make. HIRED and REJECTED are final. */
export const COMPANY_STATUS_FLOW: Record<ApplicationStatus, ApplicationStatus[]> = {
	[ApplicationStatus.SUBMITTED]: [ApplicationStatus.REVIEWING, ApplicationStatus.REJECTED],
	[ApplicationStatus.REVIEWING]: [ApplicationStatus.INTERVIEW, ApplicationStatus.REJECTED],
	[ApplicationStatus.INTERVIEW]: [ApplicationStatus.OFFER, ApplicationStatus.REJECTED],
	[ApplicationStatus.OFFER]: [ApplicationStatus.HIRED, ApplicationStatus.REJECTED],
	[ApplicationStatus.HIRED]: [],
	[ApplicationStatus.REJECTED]: [],
	[ApplicationStatus.WITHDRAWN]: [],
};

/** A DEVELOPER may withdraw while the process is still open. */
export const WITHDRAWABLE_STATUSES: ApplicationStatus[] = [
	ApplicationStatus.SUBMITTED,
	ApplicationStatus.REVIEWING,
	ApplicationStatus.INTERVIEW,
	ApplicationStatus.OFFER,
];
