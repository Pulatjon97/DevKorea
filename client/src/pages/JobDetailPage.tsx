import { Alert, Box, Button, Card, Chip, Container, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Skeleton, Stack, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import BookmarkBorderRoundedIcon from '@mui/icons-material/BookmarkBorderRounded';
import BookmarkRoundedIcon from '@mui/icons-material/BookmarkRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import FlightTakeoffRoundedIcon from '@mui/icons-material/FlightTakeoffRounded';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import TranslateRoundedIcon from '@mui/icons-material/TranslateRounded';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import { FormEvent, ReactNode, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { useAuth } from '../auth/AuthContext';
import { t, tp } from '../i18n';
import { ErrorState, MemberAvatar, SkillChips } from '../components/Bits';
import { AdminBox, JobActions } from '../components/AdminTools';
import { Comments } from '../components/Comments';
import { ApplicantStats } from '../components/ApplicantStats';
import { JobMatchCard } from '../components/JobMatchCard';
import { daysLeft, displayName, formatDate, koreanLabel, label, salary, timeAgo } from '../lib/labels';
import { useAsync } from '../lib/useAsync';
import { useToast } from '../lib/toast';
import { Job } from '../lib/types';

function Fact({ icon, title, value }: { icon?: ReactNode; title: string; value: ReactNode }) {
	return (
		<Box>
			<Typography variant="body2" color="text.secondary">{title}</Typography>
			<Stack direction="row" alignItems="center" gap={0.75} sx={{ fontWeight: 700, mt: 0.25 }}>
				{icon}
				{value}
			</Stack>
		</Box>
	);
}

export default function JobDetailPage() {
	const { id = '' } = useParams();
	const navigate = useNavigate();
	const { member, openAuth } = useAuth();
	const toast = useToast();
	const [applyOpen, setApplyOpen] = useState(false);
	const [cover, setCover] = useState('');
	const [resume, setResume] = useState('');
	const [applyError, setApplyError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	const { data: job, loading, error, reload, setData } = useAsync(
		() => gql<{ getJob: Job }>(Q.job, { id }).then((d) => d.getJob),
		[id, member?._id],
	);

	if (error) return <Container sx={{ py: 6 }}><ErrorState message={error} onRetry={reload} /></Container>;
	if (loading && !job) return <Container maxWidth="lg" sx={{ py: 6 }}><Skeleton variant="rounded" height={420} /></Container>;
	if (!job) return null;

	const company = job.memberData;
	const isOwner = member?._id === job.memberId;
	const saved = !!job.meLiked?.length;
	const left = daysLeft(job.jobDeadline);
	const open = job.jobStatus === 'ACTIVE' && (left === null || left >= 0);

	const toggleSave = async () => {
		if (!member) return openAuth('login');
		try {
			const d = await gql<{ likeTargetJob: Job }>(Q.likeJob, { id: job._id });
			setData({ ...job, jobLikes: d.likeTargetJob.jobLikes, meLiked: d.likeTargetJob.meLiked });
		} catch (err) {
			toast((err as Error).message, 'error');
		}
	};

	const startApply = () => {
		if (!member) return openAuth('signup');
		if (member.memberType !== 'DEVELOPER') return toast(t('job.onlyDevelopers'), 'info');
		setApplyError(null);
		setApplyOpen(true);
	};

	const apply = async (e: FormEvent) => {
		e.preventDefault();
		setBusy(true);
		setApplyError(null);
		try {
			await gql(Q.apply, { input: { jobId: job._id, coverLetter: cover.trim(), ...(resume.trim() ? { resumeUrl: resume.trim() } : {}) } });
			setApplyOpen(false);
			setData({ ...job, meApplied: true, jobApplications: job.jobApplications + 1 });
			toast(t('job.sentToast'));
		} catch (err) {
			setApplyError((err as Error).message);
		} finally {
			setBusy(false);
		}
	};

	return (
		<Container maxWidth="lg" sx={{ py: 5 }}>
			<Grid container spacing={3}>
				<Grid size={{ xs: 12, md: 8 }}>
					<Card sx={{ p: { xs: 3, md: 4 } }}>
						<Stack direction="row" gap={2} alignItems="center">
							<MemberAvatar member={company} square size={64} />
							<Box>
								<Typography component={RouterLink} to={`/members/${job.memberId}`} fontWeight={700} sx={{ color: 'primary.main', textDecoration: 'none' }}>
									{displayName(company)}
								</Typography>
								<Typography variant="body2" color="text.secondary">
									{t('job.postedAgo', { ago: timeAgo(job.createdAt) })} · {tp('job.applicants', job.jobApplications)}
								</Typography>
							</Box>
						</Stack>
						<Typography variant="h3" sx={{ mt: 3, fontSize: { xs: 28, md: 36 } }}>{job.jobTitle}</Typography>
						<Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 2 }}>
							{job.jobStatus === 'CLOSED' && <Chip label={t('job.closed')} />}
							{job.jobVisaSponsor && <Chip icon={<FlightTakeoffRoundedIcon />} label={t('job.visaLong')} sx={{ bgcolor: 'good.main', color: 'good.contrastText', '& .MuiChip-icon': { color: 'inherit' } }} />}
							<Chip icon={<TranslateRoundedIcon />} label={koreanLabel(job.jobKoreanLevel)} />
							<Chip label={label(job.jobCategory)} />
							<Chip label={label(job.jobType)} />
						</Stack>
						<AdminBox status={job.jobStatus}>
							<JobActions job={job} onChange={setData} onGone={() => navigate('/jobs')} />
						</AdminBox>

						<Grid container spacing={3} sx={{ mt: 2, p: 2.5, bgcolor: 'soft.main', borderRadius: 3 }}>
							<Grid size={{ xs: 6, sm: 3 }}><Fact title={t('job.salary')} value={salary(job.jobSalaryMin, job.jobSalaryMax).replace(` ${t('job.perYear')}`, '')} /></Grid>
							<Grid size={{ xs: 6, sm: 3 }}><Fact title={t('job.location')} icon={<PlaceOutlinedIcon fontSize="small" />} value={`${label(job.jobLocation)} · ${label(job.jobWorkMode)}`} /></Grid>
							<Grid size={{ xs: 6, sm: 3 }}><Fact title={t('job.level')} value={t('job.levelYears', { level: label(job.jobLevel), n: job.jobExperienceMin })} /></Grid>
							<Grid size={{ xs: 6, sm: 3 }}>
								<Fact title={t('job.deadline')} value={job.jobDeadline ? `${formatDate(job.jobDeadline)}${left !== null && left >= 0 ? ` (D-${left})` : ''}` : t('job.openUntilFilled')} />
							</Grid>
						</Grid>

						<Typography variant="h6" sx={{ mt: 4, mb: 1 }}>{t('job.about')}</Typography>
						<Typography sx={{ whiteSpace: 'pre-wrap', lineHeight: 1.75 }}>{job.jobDesc}</Typography>

						<Typography variant="h6" sx={{ mt: 4, mb: 1.5 }}>{t('job.stack')}</Typography>
						<SkillChips skills={job.jobSkills} size="medium" />

						{job.jobBenefits.length > 0 && (
							<>
								<Typography variant="h6" sx={{ mt: 4, mb: 1.5 }}>{t('job.benefits')}</Typography>
								<Stack gap={1}>
									{job.jobBenefits.map((b) => (
										<Stack key={b} direction="row" gap={1} alignItems="center">
											<CheckCircleRoundedIcon sx={{ color: 'success.main', fontSize: 20 }} /> {b}
										</Stack>
									))}
								</Stack>
							</>
						)}
						{job.jobAddress && (
							<Typography color="text.secondary" sx={{ mt: 4 }}>
								<b>{t('job.office')}</b> {job.jobAddress}
							</Typography>
						)}
					</Card>

					<Card sx={{ p: { xs: 3, md: 4 }, mt: 3 }}>
						<Comments group="JOB" refId={job._id} onCountChange={(d) => setData({ ...job, jobComments: job.jobComments + d })} />
					</Card>
				</Grid>

				<Grid size={{ xs: 12, md: 4 }}>
					<Stack gap={2} sx={{ position: { md: 'sticky' }, top: 88 }}>
						<Card sx={{ p: 3 }}>
							<Typography variant="h5">{salary(job.jobSalaryMin, job.jobSalaryMax)}</Typography>
							<Stack direction="row" gap={2} sx={{ mt: 1, color: 'text.secondary' }}>
								<Stack direction="row" gap={0.5} alignItems="center"><VisibilityOutlinedIcon fontSize="small" /> {job.jobViews}</Stack>
								<Stack direction="row" gap={0.5} alignItems="center"><BookmarkBorderRoundedIcon fontSize="small" /> {job.jobLikes}</Stack>
							</Stack>
							<Divider sx={{ my: 2 }} />
							{isOwner ? (
								<Stack gap={1}>
									<Button variant="contained" startIcon={<EditOutlinedIcon />} onClick={() => navigate(`/post-job/${job._id}`)}>{t('job.edit')}</Button>
									<Button variant="outlined" onClick={() => navigate(`/dashboard?job=${job._id}`)}>{t('job.viewApplicants', { n: job.jobApplications })}</Button>
								</Stack>
							) : job.meApplied ? (
								<Alert icon={<CheckCircleRoundedIcon />} severity="success">
									{t('job.youApplied')} <RouterLink to="/me">{t('job.track')}</RouterLink>
								</Alert>
							) : open ? (
								<Button fullWidth size="large" variant="contained" color="secondary" onClick={startApply}>{t('job.applyNow')}</Button>
							) : (
								<Alert severity="info">{t('job.notAccepting')}</Alert>
							)}
							{!isOwner && (
								<Button fullWidth sx={{ mt: 1 }} startIcon={saved ? <BookmarkRoundedIcon /> : <BookmarkBorderRoundedIcon />} onClick={toggleSave} color={saved ? 'secondary' : 'primary'}>
									{saved ? t('job.saved') : t('job.saveForLater')}
								</Button>
							)}
						</Card>

						{isOwner && <ApplicantStats jobId={job._id} showPeople />}
						{(open || job.meApplied) && !isOwner && <JobMatchCard job={job} />}

						{company && (
							<Card sx={{ p: 3 }}>
								<Stack direction="row" gap={1.5} alignItems="center">
									<MemberAvatar member={company} square size={48} />
									<Box>
										<Typography fontWeight={700}>{displayName(company)}</Typography>
										<Typography variant="body2" color="text.secondary">
											{[company.companyIndustry, label(company.companySize)].filter(Boolean).join(' · ')}
										</Typography>
									</Box>
								</Stack>
								{company.memberDesc && <Typography variant="body2" sx={{ mt: 2 }} color="text.secondary">{company.memberDesc}</Typography>}
								<Button fullWidth variant="outlined" sx={{ mt: 2 }} component={RouterLink} to={`/members/${company._id}`}>
									{t('job.companyPage', { n: company.memberJobs ?? 0 })}
								</Button>
							</Card>
						)}
					</Stack>
				</Grid>
			</Grid>

			<Dialog open={applyOpen} onClose={() => setApplyOpen(false)} fullWidth maxWidth="sm">
				<Box component="form" onSubmit={apply}>
					<DialogTitle>{t('job.applyTitle', { title: job.jobTitle })}</DialogTitle>
					<DialogContent>
						<Typography color="text.secondary" sx={{ mb: 2 }}>
							{t('job.applyInfo', { company: displayName(company) })}
						</Typography>
						<TextField
							fullWidth
							multiline
							minRows={6}
							label={t('job.coverLetter')}
							value={cover}
							onChange={(e) => setCover(e.target.value)}
							required
							helperText={t('job.coverHelp', { n: cover.trim().length })}
							inputProps={{ maxLength: 3000 }}
						/>
						<TextField fullWidth label={t('job.resume')} placeholder="https://…" value={resume} onChange={(e) => setResume(e.target.value)} sx={{ mt: 2 }} />
						{applyError && <Alert severity="error" sx={{ mt: 2 }}>{applyError}</Alert>}
					</DialogContent>
					<DialogActions sx={{ px: 3, pb: 3 }}>
						<Button onClick={() => setApplyOpen(false)}>{t('common.cancel')}</Button>
						<Button type="submit" variant="contained" color="secondary" disabled={busy || cover.trim().length < 20}>
							{busy ? t('job.sending') : t('job.send')}
						</Button>
					</DialogActions>
				</Box>
			</Dialog>
		</Container>
	);
}
