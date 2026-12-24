import { Box, Button, Card, Chip, Container, Link, Skeleton, Stack, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import GitHubIcon from '@mui/icons-material/GitHub';
import LanguageRoundedIcon from '@mui/icons-material/LanguageRounded';
import FlightTakeoffRoundedIcon from '@mui/icons-material/FlightTakeoffRounded';
import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { t } from '../i18n';
import { useAuth } from '../auth/AuthContext';
import { EmptyState, ErrorState, MemberAvatar, SkillChips } from '../components/Bits';
import { AdminBox, MemberActions } from '../components/AdminTools';
import { Comments } from '../components/Comments';
import { JobCard } from '../components/JobCard';
import { displayName, koreanLabel, label } from '../lib/labels';
import { useAsync } from '../lib/useAsync';
import { useToast } from '../lib/toast';
import { Job, Member, Paged } from '../lib/types';
import { colors } from '../theme';

/** Public page of a company or a developer */
export default function MemberPage() {
	const { id = '' } = useParams();
	const { member: me, openAuth } = useAuth();
	const toast = useToast();
	const [busy, setBusy] = useState(false);

	const { data: m, loading, error, reload, setData } = useAsync(() => gql<{ getMember: Member }>(Q.getMember, { id }).then((d) => d.getMember), [id, me?._id]);
	const jobs = useAsync(
		() =>
			m?.memberType === 'COMPANY'
				? gql<{ getJobs: Paged<Job> }>(Q.jobs, { input: { page: 1, limit: 20, search: { memberId: id } } }).then((d) => d.getJobs)
				: Promise.resolve(null),
		[id, m?.memberType],
	);

	if (error) return <Container sx={{ py: 6 }}><ErrorState message={error} onRetry={reload} /></Container>;
	if (loading && !m) return <Container sx={{ py: 6 }}><Skeleton variant="rounded" height={300} /></Container>;
	if (!m) return null;

	const isCompany = m.memberType === 'COMPANY';
	const following = !!m.meFollowed?.length;
	const isMe = me?._id === m._id;

	const toggleFollow = async () => {
		if (!me) return openAuth('login');
		setBusy(true);
		try {
			await gql(following ? Q.unsubscribe : Q.subscribe, { id: m._id });
			setData({ ...m, meFollowed: following ? [] : [{ myFollowing: true }], memberFollowers: (m.memberFollowers ?? 0) + (following ? -1 : 1) });
			toast(following ? t('member.unfollowed') : t('member.nowFollow', { name: displayName(m) }), 'info');
		} catch (err) {
			toast((err as Error).message, 'error');
		} finally {
			setBusy(false);
		}
	};

	return (
		<>
			<Box sx={(th) => ({ bgcolor: th.palette.mode === 'dark' ? '#070b17' : colors.navy, height: 140 })} />
			<Container maxWidth="lg" sx={{ mt: -8, pb: 5 }}>
				<Card sx={{ p: { xs: 3, md: 4 } }}>
					<Stack direction={{ xs: 'column', sm: 'row' }} gap={3} alignItems={{ sm: 'flex-end' }}>
						<Box sx={{ border: 4, borderColor: 'background.paper', borderRadius: isCompany ? 3 : '50%', bgcolor: 'background.paper', width: 'fit-content' }}>
							<MemberAvatar member={m} size={96} square={isCompany} />
						</Box>
						<Box sx={{ flex: 1 }}>
							<Typography variant="h4">{displayName(m)}</Typography>
							<Typography color="text.secondary">
								{isCompany
									? [m.companyIndustry, label(m.memberLocation), m.companySize && t('member.companySize', { size: label(m.companySize) })].filter(Boolean).join(' · ')
									: [m.memberTitle || t('role.DEVELOPER'), label(m.memberLocation)].filter(Boolean).join(' · ')}
							</Typography>
							<Stack direction="row" gap={2} sx={{ mt: 1, color: 'text.secondary' }}>
								<span><b>{m.memberFollowers ?? 0}</b> {t('member.followers')}</span>
								<span><b>{m.memberFollowings ?? 0}</b> {t('member.following')}</span>
								{isCompany ? <span><b>{m.memberJobs ?? 0}</b> {t('member.openJobs')}</span> : <span><b>{m.memberArticles ?? 0}</b> {t('member.posts')}</span>}
							</Stack>
						</Box>
						{!isMe && (
							<Button variant={following ? 'outlined' : 'contained'} onClick={toggleFollow} disabled={busy}>
								{following ? t('member.followingBtn') : t('member.follow')}
							</Button>
						)}
					</Stack>
					<AdminBox status={m.memberStatus} until={m.memberFrozenUntil}>
						<MemberActions target={m} onChange={setData} />
					</AdminBox>
				</Card>

				<Grid container spacing={3} sx={{ mt: 0 }}>
					<Grid size={{ xs: 12, md: 4 }}>
						<Card sx={{ p: 3 }}>
							<Typography variant="h6" sx={{ mb: 1.5 }}>{t('member.about')}</Typography>
							<Typography color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>{m.memberDesc || t('member.noDesc')}</Typography>
							{!isCompany && (
								<Stack gap={1.5} sx={{ mt: 2.5 }}>
									<Stack direction="row" gap={1} flexWrap="wrap">
										{m.memberOpenToWork && <Chip size="small" color="success" label={t('talent.openToWork')} />}
										<Chip size="small" label={t('member.yearsExp', { n: m.memberExperience ?? 0 })} />
										{m.memberKoreanLevel && <Chip size="small" label={koreanLabel(m.memberKoreanLevel)} />}
										{m.memberNeedsVisa && <Chip size="small" icon={<FlightTakeoffRoundedIcon />} variant="outlined" label={t('member.needsVisaLong')} />}
									</Stack>
									<SkillChips skills={m.memberSkills} levels={m.memberSkillLevels} />
								</Stack>
							)}
							<Stack gap={1} sx={{ mt: 2.5 }}>
								{m.memberGithub && (
									<Link href={m.memberGithub} target="_blank" rel="noreferrer" sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
										<GitHubIcon fontSize="small" /> GitHub
									</Link>
								)}
								{(m.memberPortfolio || m.companyWebsite) && (
									<Link href={(m.memberPortfolio || m.companyWebsite)!} target="_blank" rel="noreferrer" sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
										<LanguageRoundedIcon fontSize="small" /> {isCompany ? t('member.website') : t('member.portfolio')}
									</Link>
								)}
							</Stack>
						</Card>
					</Grid>
					<Grid size={{ xs: 12, md: 8 }}>
						{isCompany && (
							<>
								<Typography variant="h5" sx={{ mb: 2 }}>{t('member.openJobsTitle')}</Typography>
								<Stack gap={2} sx={{ mb: 4 }}>
									{jobs.data?.list.length ? jobs.data.list.map((j) => <JobCard key={j._id} job={j} />) : <EmptyState title={t('member.noJobs')} text={t('member.noJobsText')} />}
								</Stack>
							</>
						)}
						<Card sx={{ p: 3 }}>
							<Comments group="MEMBER" refId={m._id} />
						</Card>
					</Grid>
				</Grid>
			</Container>
		</>
	);
}
