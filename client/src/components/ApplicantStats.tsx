import { Box, Card, LinearProgress, Skeleton, Stack, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import { Link as RouterLink } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { t, tp } from '../i18n';
import { displayName, label } from '../lib/labels';
import { useAsync } from '../lib/useAsync';
import { Application, JobApplicantStats, Paged } from '../lib/types';
import { ErrorState, MemberAvatar } from './Bits';

/** Same colour rule everywhere: strong, partial or weak fit */
export const fitColor = (percent: number) => (percent >= 70 ? 'success' : percent >= 40 ? 'warning' : 'error');

/** A labelled 0-100% bar */
export function FitBar({ title, percent, info, colored }: { title: string; percent: number; info?: string; colored?: boolean }) {
	return (
		<Box sx={{ minWidth: 0 }}>
			<Stack direction="row" justifyContent="space-between" gap={1}>
				<Typography variant="body2" color="text.secondary" noWrap>{title}</Typography>
				<Typography variant="body2" fontWeight={700} noWrap>{info ? `${info} · ${percent}%` : `${percent}%`}</Typography>
			</Stack>
			<LinearProgress variant="determinate" value={percent} color={colored ? fitColor(percent) : 'primary'} aria-label={title} sx={{ mt: 0.5, height: 6, borderRadius: 3 }} />
		</Box>
	);
}

/** Company only: how the applicants of one job fit what it asks for. `showPeople` adds the best matches by name. */
export function ApplicantStats({ jobId, showPeople }: { jobId: string; showPeople?: boolean }) {
	const { data, loading, error, reload } = useAsync(
		() => gql<{ getJobApplicantStats: JobApplicantStats }>(Q.jobApplicantStats, { id: jobId }).then((d) => d.getJobApplicantStats),
		[jobId],
	);
	const people = useAsync(
		() =>
			showPeople
				? gql<{ getCompanyApplications: Paged<Application> }>(Q.companyApplications, { input: { page: 1, limit: 10, sort: 'matchScore', direction: 'DESC', search: { jobId } } }).then((d) => d.getCompanyApplications.list)
				: Promise.resolve([]),
		[jobId, showPeople],
	);

	if (error) return <ErrorState message={error} onRetry={reload} />;
	if (loading && !data) return <Skeleton variant="rounded" height={220} />;
	if (!data || data.applicants === 0) return null;

	const columns = showPeople ? { xs: 12 } : { xs: 12, sm: 6, md: 4 };
	return (
		<Card sx={{ p: 3 }}>
			<Typography variant="h6">{t('fit.title')}</Typography>
			<Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
				{tp('job.applicants', data.applicants)} · {t('fit.average', { n: data.averageSkillScore })} · {t('fit.allSkills', { n: data.withAllSkills })}
			</Typography>

			{showPeople && !!people.data?.length && (
				<Stack gap={1.75} sx={{ mt: 2.5 }}>
					{people.data.map((a) => a.match && (
						<Stack key={a._id} direction="row" gap={1.5} alignItems="center" component={RouterLink} to={`/members/${a.memberData?._id}`} sx={{ textDecoration: 'none', color: 'text.primary' }}>
							<MemberAvatar member={a.memberData} size={32} />
							<Box sx={{ flex: 1, minWidth: 0 }}>
								<FitBar title={displayName(a.memberData)} percent={a.match.skillScore} colored />
							</Box>
						</Stack>
					))}
				</Stack>
			)}

			<Typography variant="body2" fontWeight={700} sx={{ mt: 3, mb: 1.5 }}>{t('fit.bySkill')}</Typography>
			<Grid container spacing={2}>
				{data.skills.map((s) => (
					<Grid key={s.skill} size={columns}>
						<FitBar title={label(s.skill)} percent={s.percent} info={`${s.count}/${data.applicants}`} />
					</Grid>
				))}
			</Grid>
		</Card>
	);
}
