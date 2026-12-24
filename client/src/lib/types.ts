export type MemberType = 'DEVELOPER' | 'COMPANY' | 'ADMIN';
export type KoreanLevel = 'NONE' | 'BASIC' | 'CONVERSATIONAL' | 'BUSINESS' | 'NATIVE';
export type JobStatus = 'ACTIVE' | 'CLOSED' | 'DELETE';
export type ApplicationStatus = 'SUBMITTED' | 'REVIEWING' | 'INTERVIEW' | 'OFFER' | 'HIRED' | 'REJECTED' | 'WITHDRAWN';

/** How well someone knows a skill, 1-100 % */
export interface SkillLevel {
	skill: string;
	level: number;
}

export interface Member {
	_id: string;
	memberType: MemberType;
	memberStatus?: string;
	memberFrozenUntil?: string | null;
	memberNick: string;
	memberPhone?: string | null;
	memberEmail?: string | null;
	memberFullName?: string | null;
	memberImage?: string | null;
	memberDesc?: string | null;
	memberLocation?: string | null;
	memberTitle?: string | null;
	memberSkills?: string[] | null;
	memberSkillLevels?: SkillLevel[] | null;
	memberExperience?: number | null;
	memberKoreanLevel?: KoreanLevel | null;
	memberOpenToWork?: boolean | null;
	memberNeedsVisa?: boolean | null;
	memberGithub?: string | null;
	memberPortfolio?: string | null;
	companyName?: string | null;
	companySize?: string | null;
	companyWebsite?: string | null;
	companyIndustry?: string | null;
	memberJobs?: number;
	memberArticles?: number;
	memberFollowers?: number;
	memberFollowings?: number;
	memberLikes?: number;
	memberViews?: number;
	createdAt?: string;
	accessToken?: string | null;
	meLiked?: { myFavorite: boolean }[] | null;
	meFollowed?: { myFollowing: boolean }[] | null;
}

export interface Job {
	_id: string;
	jobStatus: JobStatus;
	jobType: string;
	jobCategory: string;
	jobLevel: string;
	jobLocation: string;
	jobWorkMode: string;
	jobTitle: string;
	jobDesc: string;
	jobAddress?: string | null;
	jobSkills: string[];
	jobBenefits: string[];
	jobSalaryMin: number;
	jobSalaryMax: number;
	jobExperienceMin: number;
	jobKoreanLevel: KoreanLevel;
	jobVisaSponsor: boolean;
	jobDeadline?: string | null;
	jobViews: number;
	jobLikes: number;
	jobComments: number;
	jobApplications: number;
	memberId: string;
	createdAt: string;
	memberData?: Member | null;
	meLiked?: { myFavorite: boolean }[] | null;
	meApplied?: boolean | null;
}

export interface Application {
	_id: string;
	applicationStatus: ApplicationStatus;
	coverLetter: string;
	resumeUrl?: string | null;
	companyNote?: string | null;
	jobId: string;
	createdAt: string;
	updatedAt: string;
	jobData?: Job | null;
	memberData?: Member | null;
	companyData?: Member | null;
	match?: ApplicantMatch | null;
}

/** Me compared with the other applicants of a job */
export interface JobMatch {
	applicants: number;
	applied: boolean;
	rank: number;
	candidates: number;
	score: number;
	averageScore?: number | null;
	chance: number;
	chanceLevel: 'HIGH' | 'MEDIUM' | 'LOW';
	skillScore: number;
	experienceScore: number;
	koreanScore: number;
	visaOk: boolean;
	skills: { skill: string; mine: boolean; rivalsWithSkill?: number | null }[];
	rivals?: { score: number; skillScore: number; skillsKnown: number }[] | null;
}

/** How one applicant fits the job post, 0-100 */
export interface ApplicantMatch {
	score: number;
	skillScore: number;
	experienceScore: number;
	koreanScore: number;
	visaOk: boolean;
	matchedSkills: string[];
	missingSkills: string[];
}

export interface JobApplicantStats {
	applicants: number;
	averageScore: number;
	averageSkillScore: number;
	withAllSkills: number;
	skills: { skill: string; count: number; percent: number }[];
}

export interface BoardArticle {
	_id: string;
	articleStatus?: string;
	articleCategory: string;
	articleTitle: string;
	articleContent: string;
	articleViews: number;
	articleLikes: number;
	articleComments: number;
	memberId: string;
	createdAt: string;
	memberData?: Member | null;
	meLiked?: { myFavorite: boolean }[] | null;
}

export interface Comment {
	_id: string;
	commentContent: string;
	memberId: string;
	createdAt: string;
	memberData?: Member | null;
}

export interface Notice {
	_id: string;
	noticeCategory: string;
	noticeStatus: string;
	noticeTitle: string;
	noticeContent: string;
	createdAt: string;
}

export interface Notification {
	_id: string;
	notificationType: string;
	notificationStatus: 'WAIT' | 'READ';
	notificationTitle: string;
	notificationDesc?: string | null;
	jobId?: string | null;
	articleId?: string | null;
	applicationId?: string | null;
	createdAt: string;
	authorData?: Member | null;
}

export interface Paged<T> {
	list: T[];
	metaCounter: { total: number }[] | null;
}

export const totalOf = (page?: Paged<unknown> | null) => page?.metaCounter?.[0]?.total ?? 0;
