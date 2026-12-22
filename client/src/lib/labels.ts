import { getLang, getLocale, has, t } from '../i18n';

/** Human labels for API enums + small formatting helpers */

export const LOCATIONS = ['SEOUL', 'PANGYO', 'SUWON', 'INCHEON', 'DAEJEON', 'DAEGU', 'BUSAN', 'GWANGJU', 'ULSAN', 'JEJU', 'OTHER'];
export const CATEGORIES = ['FRONTEND', 'BACKEND', 'FULLSTACK', 'MOBILE', 'DEVOPS', 'DATA', 'AI_ML', 'QA', 'SECURITY', 'GAME', 'EMBEDDED'];
export const LEVELS = ['INTERN', 'JUNIOR', 'MIDDLE', 'SENIOR', 'LEAD'];
export const JOB_TYPES = ['FULL_TIME', 'CONTRACT', 'PART_TIME', 'INTERNSHIP'];
export const WORK_MODES = ['ONSITE', 'HYBRID', 'REMOTE'];
export const KOREAN_LEVELS = ['NONE', 'BASIC', 'CONVERSATIONAL', 'BUSINESS', 'NATIVE'] as const;
export const COMPANY_SIZES = ['STARTUP', 'SMALL', 'MEDIUM', 'LARGE', 'ENTERPRISE'];
export const ARTICLE_CATEGORIES = ['FREE', 'QNA', 'CAREER', 'LIFE_IN_KOREA', 'NEWS'];
export const SKILLS = [
	'JAVASCRIPT', 'TYPESCRIPT', 'REACT', 'NEXTJS', 'VUE', 'ANGULAR', 'NODEJS', 'NESTJS', 'EXPRESS', 'JAVA', 'SPRING',
	'KOTLIN', 'PYTHON', 'DJANGO', 'FASTAPI', 'GO', 'RUST', 'CPP', 'CSHARP', 'DOTNET', 'PHP', 'SWIFT', 'FLUTTER',
	'REACT_NATIVE', 'ANDROID', 'IOS', 'MYSQL', 'POSTGRESQL', 'MONGODB', 'REDIS', 'GRAPHQL', 'AWS', 'GCP', 'AZURE',
	'DOCKER', 'KUBERNETES', 'TENSORFLOW', 'PYTORCH', 'UNITY', 'UNREAL',
];


/** Tech names stay the same in every language */
const TECH: Record<string, string> = {
	JAVASCRIPT: 'JavaScript', TYPESCRIPT: 'TypeScript', NEXTJS: 'Next.js', NODEJS: 'Node.js', NESTJS: 'NestJS',
	FASTAPI: 'FastAPI', CPP: 'C++', CSHARP: 'C#', DOTNET: '.NET', PHP: 'PHP', IOS: 'iOS', MYSQL: 'MySQL',
	POSTGRESQL: 'PostgreSQL', MONGODB: 'MongoDB', GRAPHQL: 'GraphQL', AWS: 'AWS', GCP: 'GCP', REACT_NATIVE: 'React Native',
	PYTORCH: 'PyTorch', TENSORFLOW: 'TensorFlow',
};

/** "FULL_TIME" -> "Full-time" / "정규직" / "To'liq stavka" / "Полная занятость" */
export const label = (value?: string | null): string => {
	if (!value) return '';
	if (TECH[value]) return TECH[value];
	if (has(`enum.${value}`)) return t(`enum.${value}`);
	return value
		.toLowerCase()
		.split('_')
		.map((w) => w.charAt(0).toUpperCase() + w.slice(1))
		.join(' ');
};

export const koreanLabel = (level?: string | null): string => (level ? t(`korean.${level}`) : '');

/** 45 -> "₩45M – ₩55M / year" (unit translated) */
export const salary = (min: number, max: number) =>
	min === max ? `₩${min}M ${t('job.perYear')}` : `₩${min}M – ₩${max}M ${t('job.perYear')}`;

const UZ_UNITS = { minute: 'daqiqa', hour: 'soat', day: 'kun', week: 'hafta', month: 'oy', year: 'yil' };

/** "3 days ago" in the active language */
export const timeAgo = (iso?: string | null): string => {
	if (!iso) return '';
	const seconds = Math.round((new Date(iso).getTime() - Date.now()) / 1000);
	if (Math.abs(seconds) < 60) return t('common.justNow');
	const rtf = new Intl.RelativeTimeFormat(getLocale(), { numeric: 'auto' });
	const units: [Intl.RelativeTimeFormatUnit, number][] = [
		['minute', 60],
		['hour', 3600],
		['day', 86400],
		['week', 604800],
		['month', 2629800],
		['year', 31557600],
	];
	let unit = units[0];
	for (const u of units) if (Math.abs(seconds) >= u[1]) unit = u;
	const value = Math.round(seconds / unit[1]);
	// Browsers have no Uzbek data for relative time, so we write it ourselves
	if (getLang() === 'uz') return `${Math.abs(value)} ${UZ_UNITS[unit[0] as keyof typeof UZ_UNITS]} ${value < 0 ? 'oldin' : 'keyin'}`;
	return rtf.format(value, unit[0]);
};

export const formatDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString(getLocale()) : '');

export const daysLeft = (iso?: string | null): number | null => {
	if (!iso) return null;
	return Math.ceil((new Date(iso).getTime() - Date.now()) / (24 * 3600 * 1000));
};

/** Images are stored as "uploads/..." on the API server */
export const imageUrl = (path?: string | null) => (path ? (path.startsWith('http') ? path : `/${path}`) : undefined);

export const displayName = (m?: { companyName?: string | null; memberFullName?: string | null; memberNick?: string } | null) =>
	m?.companyName || m?.memberFullName || m?.memberNick || '';

export const initials = (name: string) =>
	name
		.split(/[\s_]+/)
		.filter(Boolean)
		.slice(0, 2)
		.map((w) => w[0]?.toUpperCase())
		.join('');
