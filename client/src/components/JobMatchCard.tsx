import { Alert, Box, Button, Card, Chip, Skeleton, Stack, Tooltip, Typography } from '@mui/material';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { Link as RouterLink } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { useAuth } from '../auth/AuthContext';
import { t, tp } from '../i18n';
import { label } from '../lib/labels';
import { useAsync } from '../lib/useAsync';
import { Job, JobMatch } from '../lib/types';
import { FitBar } from './ApplicantStats';
import { skillLabel } from './Bits';

const LEVEL_COLOR = { HIGH: 'success', MEDIUM: 'warning', LOW: 'error' } as const;

/** 0 -> A, 25 -> Z, 26 -> 27 */
const letter = (i: number) => (i < 26 ? String.fromCharCode(65 + i) : String(i + 1));
/** Longer lists show the first ones, and always me */
const MAX_ROWS = 10;

/** "How many applied, and what are my chances?" Developers get the comparison, guests an invitation to log in. */
export function JobMatchCard({ job }: { job: Job }) {
	const { member, openAuth } = useAuth();
	const isDeveloper = member?.memberType === 'DEVELOPER';

	const { data, loading, error, reload } = useAsync(
		() => (isDeveloper ? gql<{ getJobMatch: JobMatch }>(Q.jobMatch, { id: job._id }).then((d) => d.getJobMatch) : Promise.resolve(null)),
		[job._id, member?._id, isDeveloper, job.meApplied],
	);

	if (member && !isDeveloper) return null; // companies and admins do not apply

	if (!member) {
		return (
			<Card sx={{ p: 3 }}>
				<Typography variant="h6">{t('match.title')}</Typography>
				<Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
					{tp('job.applicants', job.jobApplications)}. {t('match.guest')}
				</Typography>
				<Button fullWidth variant="outlined" sx={{ mt: 2 }} onClick={() => openAuth('login')}>{t('match.login')}</Button>
			</Card>
		);
	}

	if (error) {
		return (
			<Card sx={{ p: 3 }}>
				<Typography variant="h6">{t('match.title')}</Typography>
				<Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{error}</Typography>
				<Button size="small" sx={{ mt: 1 }} onClick={reload}>{t('common.tryAgain')}</Button>
			</Card>
		);
	}
	if (loading && !data) return <Skeleton variant="rounded" height={320} />;
	if (!data) return null;

	const mine = (s: { mine: boolean }) => (s.mine ? member.memberSkillLevels : null);
	const missing = data.skills.filter((s) => !s.mine);
	const known = data.skills.length - missing.length;
	// me and the others in one list, best first; the others are only letters
	const ranking = data.rivals && [
		...data.rivals.slice(0, data.rank - 1).map((r, i) => ({ ...r, name: t('match.candidate', { x: letter(i) }), me: false })),
		{ score: data.score, skillScore: data.skillScore, skillsKnown: known, name: t('match.you'), me: true },
		...data.rivals.slice(data.rank - 1).map((r, i) => ({ ...r, name: t('match.candidate', { x: letter(data.rank - 1 + i) }), me: false })),
	];

	return (
		<Card sx={{ p: 3 }}>
			<Stack direction="row" justifyContent="space-between" alignItems="center" gap={1}>
				<Typography variant="h6">{t('match.title')}</Typography>
				<Chip size="small" color={LEVEL_COLOR[data.chanceLevel]} label={t(`match.level.${data.chanceLevel}`)} />
			</Stack>
			<Typography variant="h3" sx={{ mt: 1 }}>~{data.chance}%</Typography>
			<Typography variant="body2" color="text.secondary">
				{tp('job.applicants', data.applicants)}
				{data.candidates > 1 && ` · ${t(data.applied ? 'match.rank' : 'match.rankIf', { rank: data.rank, total: data.candidates })}`}
			</Typography>

			{!data.visaOk && <Alert severity="warning" sx={{ mt: 2 }}>{t('match.noVisa')}</Alert>}

			<Stack gap={1.5} sx={{ mt: 2 }}>
				<FitBar title={t('match.skills')} percent={data.skillScore} />
				<FitBar title={t('match.experience')} percent={data.experienceScore} />
				<FitBar title={t('match.korean')} percent={data.koreanScore} />
			</Stack>
			<Typography variant="body2" sx={{ mt: 2 }}>
				{t('match.score', { n: data.score })}
				{data.averageScore != null && ` · ${t('match.average', { n: data.averageScore })}`}
			</Typography>

			<Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 2 }}>
				{data.skills.map((s) => {
					const chip = (
						<Chip
							key={s.skill}
							size="small"
							icon={s.mine ? <CheckRoundedIcon /> : <CloseRoundedIcon />}
							label={s.rivalsWithSkill == null ? skillLabel(s.skill, mine(s)) : `${skillLabel(s.skill, mine(s))} · ${s.rivalsWithSkill}/${data.candidates - 1}`}
							variant={s.mine ? 'filled' : 'outlined'}
							aria-label={`${label(s.skill)}: ${t(s.mine ? 'match.have' : 'match.missing')}`}
							sx={s.mine ? { bgcolor: 'good.main', color: 'good.contrastText', '& .MuiChip-icon': { color: 'inherit' } } : { color: 'text.secondary' }}
						/>
					);
					return s.rivalsWithSkill == null ? chip : (
						<Tooltip key={s.skill} title={t('match.othersHave', { n: s.rivalsWithSkill, total: data.candidates - 1 })}>{chip}</Tooltip>
					);
				})}
			</Stack>
			{missing.length > 0 && (
				<Typography variant="body2" sx={{ mt: 1.5 }}>
					{t('match.tip')} <RouterLink to="/profile">{t('match.updateProfile')}</RouterLink>
				</Typography>
			)}
			{ranking && (
				<Box sx={{ mt: 2.5 }}>
					<Typography variant="body2" fontWeight={700}>{t('match.compare')}</Typography>
					<Stack gap={1.25} sx={{ mt: 1.25 }}>
						{ranking.map((r, i) => (i < MAX_ROWS || r.me) && (
							<Box key={r.name} sx={r.me ? { bgcolor: 'tint.main', borderRadius: 2, p: 1, mx: -1 } : undefined}>
								<FitBar title={r.name} percent={r.skillScore} info={`${r.skillsKnown}/${data.skills.length}`} colored />
							</Box>
						))}
					</Stack>
				</Box>
			)}
			<Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 2 }}>{t('match.note')}</Typography>
		</Card>
	);
}
