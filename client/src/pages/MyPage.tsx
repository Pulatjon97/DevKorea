import { Box, Button, Card, Container, Skeleton, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { t } from '../i18n';
import { useAuth } from '../auth/AuthContext';
import { EmptyState, ErrorState, MemberAvatar, Pager } from '../components/Bits';
import { JobCard } from '../components/JobCard';
import { StatusChip } from '../components/StatusChip';
import { displayName, label, salary, timeAgo } from '../lib/labels';
import { useAsync } from '../lib/useAsync';
import { useToast } from '../lib/toast';
import { Application, ApplicationStatus, Job, Paged, totalOf } from '../lib/types';

const STEPS: ApplicationStatus[] = ['SUBMITTED', 'REVIEWING', 'INTERVIEW', 'OFFER', 'HIRED'];
const OPEN: ApplicationStatus[] = ['SUBMITTED', 'REVIEWING', 'INTERVIEW', 'OFFER'];

/** Progress bar: Submitted → Reviewing → Interview → Offer → Hired */
function Progress({ status }: { status: ApplicationStatus }) {
	const index = STEPS.indexOf(status);
	const stopped = status === 'REJECTED' || status === 'WITHDRAWN';
	return (
		<Stack direction="row" gap={0.5} sx={{ mt: 1.5 }}>
			{STEPS.map((s, i) => (
				<Box key={s} sx={{ flex: 1 }}>
					<Box sx={{ height: 6, borderRadius: 3, bgcolor: stopped ? 'action.disabledBackground' : i <= index ? (status === 'HIRED' ? 'success.main' : 'primary.main') : 'action.disabledBackground' }} />
					<Typography variant="caption" color={i <= index && !stopped ? 'text.primary' : 'text.secondary'} sx={{ display: { xs: 'none', sm: 'block' } }}>
						{label(s)}
					</Typography>
				</Box>
			))}
		</Stack>
	);
}

export default function MyPage() {
	const { member } = useAuth();
	const toast = useToast();
	const [params, setParams] = useSearchParams();
	const tab = params.get('tab') ?? 'applications';
	const [page, setPage] = useState(1);

	const apps = useAsync(
		() => (tab === 'applications' ? gql<{ getMyApplications: Paged<Application> }>(Q.myApplications, { input: { page, limit: 10, search: {} } }).then((d) => d.getMyApplications) : Promise.resolve(null)),
		[tab, page],
	);
	const jobs = useAsync(
		() =>
			tab === 'saved'
				? gql<{ getSavedJobs: Paged<Job> }>(Q.savedJobs, { input: { page, limit: 10 } }).then((d) => d.getSavedJobs)
				: tab === 'recent'
					? gql<{ getVisitedJobs: Paged<Job> }>(Q.visitedJobs, { input: { page, limit: 10 } }).then((d) => d.getVisitedJobs)
					: Promise.resolve(null),
		[tab, page],
	);

	const withdraw = async (a: Application) => {
		if (!window.confirm(t('me.confirmWithdraw', { title: a.jobData?.jobTitle ?? '' }))) return;
		try {
			await gql(Q.withdraw, { id: a._id });
			toast(t('me.withdrawn'), 'info');
			apps.reload();
		} catch (err) {
			toast((err as Error).message, 'error');
		}
	};

	const switchTab = (t: string) => {
		setParams({ tab: t });
		setPage(1);
	};

	return (
		<Container maxWidth="md" sx={{ py: 5 }}>
			<Stack direction="row" gap={2} alignItems="center" sx={{ mb: 3 }}>
				<MemberAvatar member={member} size={56} />
				<Box sx={{ flex: 1 }}>
					<Typography variant="h4">{displayName(member)}</Typography>
					<Typography color="text.secondary">{member?.memberTitle || t('role.DEVELOPER')}</Typography>
				</Box>
				<Button variant="outlined" component={RouterLink} to="/profile">{t('nav.editProfile')}</Button>
			</Stack>
			<Tabs value={tab} onChange={(_, v) => switchTab(v)} sx={{ mb: 3 }}>
				<Tab value="applications" label={t('me.applications')} />
				<Tab value="saved" label={t('me.saved')} />
				<Tab value="recent" label={t('me.recent')} />
			</Tabs>

			{tab === 'applications' &&
				(apps.error ? (
					<ErrorState message={apps.error} onRetry={apps.reload} />
				) : apps.loading && !apps.data ? (
					<Skeleton variant="rounded" height={160} />
				) : totalOf(apps.data) === 0 ? (
					<EmptyState title={t('me.noApps')} text={t('me.noAppsText')} action={<Button variant="contained" component={RouterLink} to="/jobs">{t('me.browse')}</Button>} />
				) : (
					<Stack gap={1.5}>
						{apps.data?.list.map((a) => (
							<Card key={a._id} sx={{ p: 2.5 }}>
								<Stack direction="row" gap={2} alignItems="flex-start">
									<MemberAvatar member={a.companyData} square size={44} />
									<Box sx={{ flex: 1, minWidth: 0 }}>
										<Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
											<Typography component={RouterLink} to={`/jobs/${a.jobId}`} fontWeight={700} sx={{ color: 'text.primary', textDecoration: 'none' }}>
												{a.jobData?.jobTitle}
											</Typography>
											<StatusChip status={a.applicationStatus} />
										</Stack>
										<Typography variant="body2" color="text.secondary">
											{displayName(a.companyData)} · {label(a.jobData?.jobLocation)} · {a.jobData && salary(a.jobData.jobSalaryMin, a.jobData.jobSalaryMax)} · {t('me.appliedAgo', { ago: timeAgo(a.createdAt) })}
										</Typography>
										<Progress status={a.applicationStatus} />
									</Box>
									{OPEN.includes(a.applicationStatus) && <Button size="small" color="inherit" onClick={() => withdraw(a)}>{t('me.withdraw')}</Button>}
								</Stack>
							</Card>
						))}
						<Pager page={page} total={totalOf(apps.data)} limit={10} onChange={setPage} />
					</Stack>
				))}

			{tab !== 'applications' &&
				(jobs.error ? (
					<ErrorState message={jobs.error} onRetry={jobs.reload} />
				) : jobs.loading && !jobs.data ? (
					<Skeleton variant="rounded" height={160} />
				) : totalOf(jobs.data) === 0 ? (
					<EmptyState title={tab === 'saved' ? t('me.noSaved') : t('me.noRecent')} text={tab === 'saved' ? t('me.noSavedText') : t('me.noRecentText')} />
				) : (
					<Stack gap={1.5}>
						{jobs.data?.list.map((j) => <JobCard key={j._id} job={j} onChange={() => tab === 'saved' && jobs.reload()} />)}
						<Pager page={page} total={totalOf(jobs.data)} limit={10} onChange={setPage} />
					</Stack>
				))}
		</Container>
	);
}
