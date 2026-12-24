import { Box, Button, Card, Chip, Collapse, Container, Link, MenuItem, Skeleton, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import AddCircleOutlineRoundedIcon from '@mui/icons-material/AddCircleOutlineRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import FlightTakeoffRoundedIcon from '@mui/icons-material/FlightTakeoffRounded';
import { useState } from 'react';
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { t, tp } from '../i18n';
import { useAuth } from '../auth/AuthContext';
import { EmptyState, ErrorState, MemberAvatar, Pager, SkillChips, skillLabel } from '../components/Bits';
import { ApplicantStats, FitBar } from '../components/ApplicantStats';
import { StatusChip } from '../components/StatusChip';
import { displayName, koreanLabel, label, salary, timeAgo } from '../lib/labels';
import { useAsync } from '../lib/useAsync';
import { useToast } from '../lib/toast';
import { Application, ApplicationStatus, Job, Paged, totalOf } from '../lib/types';

/** Same rules as the API's COMPANY_STATUS_FLOW */
const NEXT: Record<ApplicationStatus, ApplicationStatus[]> = {
	SUBMITTED: ['REVIEWING', 'REJECTED'],
	REVIEWING: ['INTERVIEW', 'REJECTED'],
	INTERVIEW: ['OFFER', 'REJECTED'],
	OFFER: ['HIRED', 'REJECTED'],
	HIRED: [],
	REJECTED: [],
	WITHDRAWN: [],
};
const PIPELINE: ApplicationStatus[] = ['SUBMITTED', 'REVIEWING', 'INTERVIEW', 'OFFER', 'HIRED', 'REJECTED', 'WITHDRAWN'];

function ApplicantCard({ app, onMoved }: { app: Application; onMoved: () => void }) {
	const toast = useToast();
	const [open, setOpen] = useState(false);
	const [note, setNote] = useState(app.companyNote ?? '');
	const [busy, setBusy] = useState(false);
	const dev = app.memberData;
	const match = app.match;
	const asked = match ? match.matchedSkills.length + match.missingSkills.length : 0;

	const move = async (status: ApplicationStatus) => {
		setBusy(true);
		try {
			await gql(Q.updateApplicationStatus, { input: { _id: app._id, applicationStatus: status, companyNote: note } });
			toast(t('dash.movedToast', { status: label(status) }));
			onMoved();
		} catch (err) {
			toast((err as Error).message, 'error');
		} finally {
			setBusy(false);
		}
	};

	return (
		<Card sx={{ p: 2.5 }}>
			<Stack direction={{ xs: 'column', sm: 'row' }} gap={2} alignItems={{ sm: 'center' }}>
				<Stack direction="row" gap={1.5} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
					<MemberAvatar member={dev} size={44} />
					<Box sx={{ minWidth: 0 }}>
						<Stack direction="row" gap={1} alignItems="center">
							<Typography component={RouterLink} to={`/members/${dev?._id}`} fontWeight={700} sx={{ color: 'text.primary', textDecoration: 'none' }}>
								{displayName(dev)}
							</Typography>
							<StatusChip status={app.applicationStatus} />
						</Stack>
						<Typography variant="body2" color="text.secondary" noWrap>
							{dev?.memberTitle || t('role.DEVELOPER')} · {t('common.years', { n: dev?.memberExperience ?? 0 })} · {koreanLabel(dev?.memberKoreanLevel)} · {t('dash.appliedTo', { title: app.jobData?.jobTitle ?? '', ago: timeAgo(app.createdAt) })}
						</Typography>
					</Box>
				</Stack>
				<Stack direction="row" gap={1} flexWrap="wrap">
					{NEXT[app.applicationStatus].map((s) => (
						<Button key={s} size="small" disabled={busy} variant={s === 'REJECTED' ? 'text' : 'contained'} color={s === 'REJECTED' ? 'error' : s === 'HIRED' ? 'success' : 'primary'} onClick={() => move(s)}>
							{t(`dash.action.${s}`)}
						</Button>
					))}
					<Button size="small" onClick={() => setOpen(!open)}>{open ? t('common.hide') : t('common.details')}</Button>
				</Stack>
			</Stack>
			{match && (
				<Grid container spacing={2} sx={{ mt: 1.5 }}>
					<Grid size={{ xs: 12, sm: 6 }}><FitBar title={t('fit.required')} percent={match.skillScore} info={`${match.matchedSkills.length}/${asked}`} colored /></Grid>
					<Grid size={{ xs: 12, sm: 6 }}><FitBar title={t('fit.overall')} percent={match.score} colored /></Grid>
				</Grid>
			)}
			<Collapse in={open}>
				<Box sx={{ mt: 2, pt: 2, borderTop: 1, borderColor: 'divider' }}>
					<Stack direction="row" gap={1} flexWrap="wrap" sx={{ mb: 1.5 }}>
						{dev?.memberNeedsVisa && <Chip size="small" icon={<FlightTakeoffRoundedIcon />} label={t('member.needsVisaLong')} variant="outlined" />}
						{!match && <SkillChips skills={dev?.memberSkills} />}
					</Stack>
					{match && (
						<Box sx={{ mb: 2 }}>
							<Typography fontWeight={700} variant="body2" sx={{ mb: 1 }}>{t('fit.required')}</Typography>
							<Stack direction="row" gap={0.75} flexWrap="wrap">
								{match.matchedSkills.map((s) => <Chip key={s} size="small" icon={<CheckRoundedIcon />} label={skillLabel(s, dev?.memberSkillLevels)} sx={{ bgcolor: 'good.main', color: 'good.contrastText', '& .MuiChip-icon': { color: 'inherit' } }} />)}
								{match.missingSkills.map((s) => <Chip key={s} size="small" icon={<CloseRoundedIcon />} label={label(s)} variant="outlined" sx={{ color: 'text.secondary' }} />)}
							</Stack>
							<Grid container spacing={2} sx={{ mt: 1.5 }}>
								<Grid size={{ xs: 12, sm: 6 }}><FitBar title={t('match.experience')} percent={match.experienceScore} /></Grid>
								<Grid size={{ xs: 12, sm: 6 }}><FitBar title={t('match.korean')} percent={match.koreanScore} /></Grid>
							</Grid>
							{!match.visaOk && <Typography variant="body2" color="warning.main" sx={{ mt: 1.5 }}>{t('fit.noVisa')}</Typography>}
						</Box>
					)}
					<Typography fontWeight={700} variant="body2">{t('job.coverLetter')}</Typography>
					<Typography sx={{ whiteSpace: 'pre-wrap', mt: 0.5 }}>{app.coverLetter}</Typography>
					<Stack direction="row" gap={2} sx={{ mt: 1.5 }} flexWrap="wrap">
						{app.resumeUrl && <Link href={app.resumeUrl} target="_blank" rel="noreferrer">{t('dash.resume')}</Link>}
						{dev?.memberGithub && <Link href={dev.memberGithub} target="_blank" rel="noreferrer">GitHub</Link>}
						{dev?.memberPortfolio && <Link href={dev.memberPortfolio} target="_blank" rel="noreferrer">{t('member.portfolio')}</Link>}
						{dev?.memberEmail && <Link href={`mailto:${dev.memberEmail}`}>{dev.memberEmail}</Link>}
					</Stack>
					<TextField fullWidth size="small" label={t('dash.privateNote')} value={note} onChange={(e) => setNote(e.target.value)} sx={{ mt: 2 }} />
				</Box>
			</Collapse>
		</Card>
	);
}

export default function DashboardPage() {
	const { member } = useAuth();
	const navigate = useNavigate();
	const toast = useToast();
	const [params, setParams] = useSearchParams();
	const jobFilter = params.get('job') ?? '';
	const [tab, setTab] = useState(jobFilter ? 'applicants' : 'overview');
	const [statusFilter, setStatusFilter] = useState('');
	const [sort, setSort] = useState('matchScore');
	const [page, setPage] = useState(1);

	const stats = useAsync(() => gql<{ getApplicationStats: { applicationStatus: ApplicationStatus; count: number }[] }>(Q.applicationStats, { jobId: jobFilter || null }).then((d) => d.getApplicationStats), [jobFilter]);
	const jobs = useAsync(() => gql<{ getCompanyJobs: Paged<Job> }>(Q.companyJobs, { input: { page: 1, limit: 100, search: {} } }).then((d) => d.getCompanyJobs), []);
	const apps = useAsync(() => {
		const search: Record<string, unknown> = {};
		if (jobFilter) search.jobId = jobFilter;
		if (statusFilter) search.applicationStatus = statusFilter;
		return gql<{ getCompanyApplications: Paged<Application> }>(Q.companyApplications, { input: { page, limit: 10, sort, direction: 'DESC', search } }).then((d) => d.getCompanyApplications);
	}, [jobFilter, statusFilter, sort, page]);

	const setJobStatus = async (job: Job, jobStatus: string) => {
		if (jobStatus === 'DELETE' && !window.confirm(t('dash.confirmDelete', { title: job.jobTitle }))) return;
		try {
			await gql(Q.updateJob, { input: { _id: job._id, jobStatus } });
			toast(jobStatus === 'CLOSED' ? t('dash.closed') : jobStatus === 'ACTIVE' ? t('dash.reopened') : t('dash.deleted'), 'info');
			jobs.reload();
		} catch (err) {
			toast((err as Error).message, 'error');
		}
	};

	const count = (s: ApplicationStatus) => stats.data?.find((x) => x.applicationStatus === s)?.count ?? 0;
	const totalApps = PIPELINE.reduce((sum, s) => sum + count(s), 0);
	const activeJobs = jobs.data?.list.filter((j) => j.jobStatus === 'ACTIVE').length ?? 0;

	return (
		<Container maxWidth="lg" sx={{ py: 5 }}>
			<Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={2}>
				<Stack direction="row" gap={2} alignItems="center">
					<MemberAvatar member={member} square size={56} />
					<Box>
						<Typography variant="h4">{displayName(member)}</Typography>
						<Typography color="text.secondary">{t('dash.subtitle')}</Typography>
					</Box>
				</Stack>
				<Button variant="contained" color="secondary" startIcon={<AddCircleOutlineRoundedIcon />} onClick={() => navigate('/post-job')}>
					{t('nav.postJob')}
				</Button>
			</Stack>

			<Grid container spacing={2} sx={{ mt: 2 }}>
				{[
					{ title: t('dash.openJobs'), value: activeJobs },
					{ title: t('dash.applications'), value: totalApps },
					{ title: t('dash.toReview'), value: count('SUBMITTED') },
					{ title: t('dash.interviews'), value: count('INTERVIEW') },
					{ title: t('dash.hired'), value: count('HIRED') },
				].map((s) => (
					<Grid key={s.title} size={{ xs: 6, sm: 4, md: 2.4 }}>
						<Card sx={{ p: 2.5 }}>
							<Typography color="text.secondary" variant="body2">{s.title}</Typography>
							<Typography variant="h4" sx={{ mt: 0.5 }}>{stats.loading && !stats.data ? '…' : s.value}</Typography>
						</Card>
					</Grid>
				))}
			</Grid>

			<Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mt: 4, mb: 2 }}>
				<Tab value="overview" label={t('dash.jobsTab', { n: jobs.data?.list.length ?? 0 })} />
				<Tab value="applicants" label={t('dash.applicantsTab', { n: totalApps })} />
			</Tabs>

			{tab === 'overview' &&
				(jobs.error ? (
					<ErrorState message={jobs.error} onRetry={jobs.reload} />
				) : jobs.loading && !jobs.data ? (
					<Skeleton variant="rounded" height={200} />
				) : !jobs.data?.list.length ? (
					<EmptyState title={t('dash.noJobs')} text={t('dash.noJobsText')} action={<Button variant="contained" onClick={() => navigate('/post-job')}>{t('nav.postJob')}</Button>} />
				) : (
					<Stack gap={1.5}>
						{jobs.data.list.map((j) => (
							<Card key={j._id} sx={{ p: 2.5 }}>
								<Stack direction={{ xs: 'column', md: 'row' }} gap={2} alignItems={{ md: 'center' }}>
									<Box sx={{ flex: 1 }}>
										<Stack direction="row" gap={1} alignItems="center">
											<Typography component={RouterLink} to={`/jobs/${j._id}`} variant="h6" sx={{ color: 'text.primary', textDecoration: 'none' }}>{j.jobTitle}</Typography>
											<Chip size="small" label={j.jobStatus === 'ACTIVE' ? t('dash.open') : t('job.closed')} color={j.jobStatus === 'ACTIVE' ? 'success' : 'default'} />
										</Stack>
										<Typography variant="body2" color="text.secondary">
											{t('dash.jobMeta', { location: label(j.jobLocation), salary: salary(j.jobSalaryMin, j.jobSalaryMax), ago: timeAgo(j.createdAt), views: j.jobViews, saves: j.jobLikes })}
										</Typography>
									</Box>
									<Stack direction="row" gap={1} flexWrap="wrap">
										<Button size="small" variant="contained" onClick={() => { setParams({ job: j._id }); setTab('applicants'); setPage(1); }}>
											{tp('job.applicants', j.jobApplications)}
										</Button>
										<Button size="small" onClick={() => navigate(`/post-job/${j._id}`)}>{t('common.edit')}</Button>
										{j.jobStatus === 'ACTIVE' ? (
											<Button size="small" onClick={() => setJobStatus(j, 'CLOSED')}>{t('dash.close')}</Button>
										) : (
											<Button size="small" onClick={() => setJobStatus(j, 'ACTIVE')}>{t('dash.reopen')}</Button>
										)}
										<Button size="small" color="error" onClick={() => setJobStatus(j, 'DELETE')}>{t('common.delete')}</Button>
									</Stack>
								</Stack>
							</Card>
						))}
					</Stack>
				))}

			{tab === 'applicants' && (
				<>
					<Stack direction={{ xs: 'column', sm: 'row' }} gap={2} alignItems={{ sm: 'flex-start' }} sx={{ mb: 2 }}>
						<TextField select label={t('dash.job')} value={jobFilter} onChange={(e) => { setParams(e.target.value ? { job: e.target.value } : {}); setPage(1); }} sx={{ minWidth: 280, bgcolor: 'background.paper' }}>
							<MenuItem value="">{t('dash.allJobs')}</MenuItem>
							{jobs.data?.list.map((j) => <MenuItem key={j._id} value={j._id}>{j.jobTitle}</MenuItem>)}
						</TextField>
						<TextField select label={t('jobs.sortBy')} value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }} sx={{ minWidth: 150, bgcolor: 'background.paper' }}>
							<MenuItem value="matchScore">{t('fit.sortBest')}</MenuItem>
							<MenuItem value="createdAt">{t('jobs.sortNewest')}</MenuItem>
						</TextField>
						<Stack direction="row" gap={0.75} flexWrap="wrap" alignItems="center">
							<Chip label={`${t('common.all')} (${totalApps})`} clickable color={statusFilter === '' ? 'primary' : 'default'} onClick={() => { setStatusFilter(''); setPage(1); }} />
							{PIPELINE.map((s) => (
								<Chip key={s} label={`${label(s)} (${count(s)})`} clickable color={statusFilter === s ? 'primary' : 'default'} onClick={() => { setStatusFilter(s); setPage(1); }} />
							))}
						</Stack>
					</Stack>
					{jobFilter && <Box sx={{ mb: 2 }}><ApplicantStats jobId={jobFilter} /></Box>}
					{apps.error ? (
						<ErrorState message={apps.error} onRetry={apps.reload} />
					) : apps.loading && !apps.data ? (
						<Skeleton variant="rounded" height={160} />
					) : totalOf(apps.data) === 0 ? (
						<EmptyState title={t('dash.noApplicants')} text={t('dash.noApplicantsText')} />
					) : (
						<Stack gap={1.5}>
							{apps.data?.list.map((a) => (
								<ApplicantCard key={a._id} app={a} onMoved={() => { apps.reload(); stats.reload(); }} />
							))}
						</Stack>
					)}
					<Pager page={page} total={totalOf(apps.data)} limit={10} onChange={setPage} />
				</>
			)}
		</Container>
	);
}
