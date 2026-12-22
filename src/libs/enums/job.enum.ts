import { registerEnumType } from '@nestjs/graphql';

export enum JobStatus {
	ACTIVE = 'ACTIVE', // open, accepting applications
	CLOSED = 'CLOSED', // filled or past the deadline
	DELETE = 'DELETE', // soft deleted
}
registerEnumType(JobStatus, { name: 'JobStatus' });

export enum JobType {
	FULL_TIME = 'FULL_TIME',
	CONTRACT = 'CONTRACT',
	PART_TIME = 'PART_TIME',
	INTERNSHIP = 'INTERNSHIP',
}
registerEnumType(JobType, { name: 'JobType' });

export enum JobCategory {
	FRONTEND = 'FRONTEND',
	BACKEND = 'BACKEND',
	FULLSTACK = 'FULLSTACK',
	MOBILE = 'MOBILE',
	DEVOPS = 'DEVOPS',
	DATA = 'DATA',
	AI_ML = 'AI_ML',
	QA = 'QA',
	SECURITY = 'SECURITY',
	GAME = 'GAME',
	EMBEDDED = 'EMBEDDED',
}
registerEnumType(JobCategory, { name: 'JobCategory' });

export enum JobLevel {
	INTERN = 'INTERN',
	JUNIOR = 'JUNIOR',
	MIDDLE = 'MIDDLE',
	SENIOR = 'SENIOR',
	LEAD = 'LEAD',
}
registerEnumType(JobLevel, { name: 'JobLevel' });

export enum JobLocation {
	SEOUL = 'SEOUL',
	PANGYO = 'PANGYO',
	SUWON = 'SUWON',
	INCHEON = 'INCHEON',
	DAEJEON = 'DAEJEON',
	DAEGU = 'DAEGU',
	BUSAN = 'BUSAN',
	GWANGJU = 'GWANGJU',
	ULSAN = 'ULSAN',
	JEJU = 'JEJU',
	OTHER = 'OTHER',
}
registerEnumType(JobLocation, { name: 'JobLocation' });

export enum WorkMode {
	ONSITE = 'ONSITE',
	HYBRID = 'HYBRID',
	REMOTE = 'REMOTE',
}
registerEnumType(WorkMode, { name: 'WorkMode' });
