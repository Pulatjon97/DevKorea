import { registerEnumType } from '@nestjs/graphql';

export enum MemberType {
	DEVELOPER = 'DEVELOPER', // looks for jobs, writes in the community
	COMPANY = 'COMPANY', // posts jobs, reviews applications
	ADMIN = 'ADMIN',
}
registerEnumType(MemberType, { name: 'MemberType' });

export enum MemberStatus {
	ACTIVE = 'ACTIVE',
	FREEZE = 'FREEZE', // blocked until memberFrozenUntil, then active again
	BLOCK = 'BLOCK',
	DELETE = 'DELETE',
}
registerEnumType(MemberStatus, { name: 'MemberStatus' });

export enum FreezePeriod {
	ONE_WEEK = 'ONE_WEEK',
	ONE_MONTH = 'ONE_MONTH',
	THREE_MONTHS = 'THREE_MONTHS',
}
registerEnumType(FreezePeriod, { name: 'FreezePeriod' });

export enum MemberAuthType {
	PHONE = 'PHONE',
	EMAIL = 'EMAIL',
}
registerEnumType(MemberAuthType, { name: 'MemberAuthType' });

export enum KoreanLevel {
	NONE = 'NONE', // English-only is fine
	BASIC = 'BASIC', // TOPIK 1-2
	CONVERSATIONAL = 'CONVERSATIONAL', // TOPIK 3-4
	BUSINESS = 'BUSINESS', // TOPIK 5-6
	NATIVE = 'NATIVE',
}
registerEnumType(KoreanLevel, { name: 'KoreanLevel' });

/** Order of Korean levels, used to match "required level <= developer level" */
export const KOREAN_LEVEL_ORDER: KoreanLevel[] = [
	KoreanLevel.NONE,
	KoreanLevel.BASIC,
	KoreanLevel.CONVERSATIONAL,
	KoreanLevel.BUSINESS,
	KoreanLevel.NATIVE,
];

export enum CompanySize {
	STARTUP = 'STARTUP', // 1-50
	SMALL = 'SMALL', // 51-200
	MEDIUM = 'MEDIUM', // 201-1000
	LARGE = 'LARGE', // 1001-5000
	ENTERPRISE = 'ENTERPRISE', // 5000+
}
registerEnumType(CompanySize, { name: 'CompanySize' });
