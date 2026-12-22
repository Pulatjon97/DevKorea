import { Box, Button, Card, Container, InputAdornment, MenuItem, Skeleton, Stack, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import FlightTakeoffRoundedIcon from '@mui/icons-material/FlightTakeoffRounded';
import TranslateRoundedIcon from '@mui/icons-material/TranslateRounded';
import PaymentsOutlinedIcon from '@mui/icons-material/PaymentsOutlined';
import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import { FormEvent, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { useAuth } from '../auth/AuthContext';
import { t, tp } from '../i18n';
import { JobCard } from '../components/JobCard';
import { MemberAvatar, SectionTitle } from '../components/Bits';
import { CATEGORIES, displayName, label, LOCATIONS } from '../lib/labels';
import { useAsync } from '../lib/useAsync';
import { BoardArticle, Job, Member, Paged, totalOf } from '../lib/types';
import { colors } from '../theme';

export default function HomePage() {
	const navigate = useNavigate();
	const { member, openAuth } = useAuth();
	const [text, setText] = useState('');
	const [location, setLocation] = useState('');

	const jobs = useAsync(
		() => gql<{ getJobs: Paged<Job> }>(Q.jobs, { input: { page: 1, limit: 6, sort: 'createdAt', direction: 'DESC', search: {} } }).then((d) => d.getJobs),
		[member?._id],
	);
	const visaJobs = useAsync(
		() => gql<{ getJobs: Paged<Job> }>(Q.jobs, { input: { page: 1, limit: 1, search: { visaSponsor: true } } }).then((d) => totalOf(d.getJobs)),
		[],
	);
	const companies = useAsync(
		() => gql<{ getCompanies: Paged<Member> }>(Q.companies, { input: { page: 1, limit: 8, sort: 'memberJobs', direction: 'DESC', search: {} } }).then((d) => d.getCompanies),
		[],
	);
	const posts = useAsync(
		() => gql<{ getBoardArticles: Paged<BoardArticle> }>(Q.articles, { input: { page: 1, limit: 4, search: {} } }).then((d) => d.getBoardArticles),
		[],
	);

	const search = (e: FormEvent) => {
		e.preventDefault();
		const params = new URLSearchParams();
		if (text.trim()) params.set('text', text.trim());
		if (location) params.set('location', location);
		navigate(`/jobs?${params.toString()}`);
	};

	return (
		<>
			{/* HERO */}
			<Box sx={{ background: `radial-gradient(1200px 400px at 80% -10%, #2a3f86 0%, ${colors.navy} 55%)`, color: '#fff', pt: { xs: 7, md: 11 }, pb: { xs: 8, md: 12 } }}>
				<Container maxWidth="lg">
					<Box sx={{ maxWidth: 760 }}>
						<Typography sx={{ color: '#ff8a8f', fontWeight: 700, mb: 1.5, letterSpacing: '.02em' }}>{t('home.eyebrow')}</Typography>
						<Typography variant="h1" sx={{ fontSize: { xs: 40, md: 60 }, lineHeight: 1.05 }}>
							{t('home.title1')} <Box component="span" sx={{ color: '#ff8a8f' }}>{t('home.title2')}</Box>
						</Typography>
						<Typography sx={{ mt: 2.5, fontSize: 19, color: 'rgba(255,255,255,.75)', maxWidth: 620 }}>
							{t('home.subtitle')}
						</Typography>
					</Box>
					<Card component="form" onSubmit={search} sx={{ mt: 5, p: 1, borderRadius: 4, maxWidth: 820, display: 'flex', gap: 1, flexDirection: { xs: 'column', sm: 'row' }, border: 0 }}>
						<TextField
							fullWidth
							placeholder={t('home.searchPlaceholder')}
							value={text}
							onChange={(e) => setText(e.target.value)}
							variant="outlined"
							sx={{ '& fieldset': { border: 0 } }}
							slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchRoundedIcon /></InputAdornment>, sx: { fontSize: 17, height: 52 } } }}
						/>
						<TextField
							select
							value={location}
							onChange={(e) => setLocation(e.target.value)}
							sx={{ minWidth: 190, '& fieldset': { border: 0 }, bgcolor: 'soft.main', borderRadius: 3 }}
							slotProps={{ select: { displayEmpty: true }, input: { sx: { height: 52 } } }}
						>
							<MenuItem value="">{t('common.allOfKorea')}</MenuItem>
							{LOCATIONS.map((l) => (
								<MenuItem key={l} value={l}>{label(l)}</MenuItem>
							))}
						</TextField>
						<Button type="submit" variant="contained" color="secondary" size="large" sx={{ px: 4, minHeight: 52, borderRadius: 3, whiteSpace: 'nowrap', flexShrink: 0 }}>
							{t('home.search')}
						</Button>
					</Card>
					<Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 2.5 }}>
						{['visa=1', 'korean=NONE', 'mode=REMOTE'].map((q, i) => (
							<Button key={q} component={RouterLink} to={`/jobs?${q}`} size="small" sx={{ color: '#fff', bgcolor: 'rgba(255,255,255,.1)', '&:hover': { bgcolor: 'rgba(255,255,255,.2)' }, borderRadius: 5, px: 2 }}>
								{[t('home.quickVisa'), t('home.quickEnglish'), t('home.quickRemote')][i]}
							</Button>
						))}
					</Stack>
				</Container>
			</Box>

			{/* WHY */}
			<Container maxWidth="lg" sx={{ mt: -5 }}>
				<Grid container spacing={2}>
					{[
						{ icon: <FlightTakeoffRoundedIcon />, title: t('home.whyVisa', { n: visaJobs.data ?? '…' }), text: t('home.whyVisaText') },
						{ icon: <TranslateRoundedIcon />, title: t('home.whyKorean'), text: t('home.whyKoreanText') },
						{ icon: <PaymentsOutlinedIcon />, title: t('home.whySalary'), text: t('home.whySalaryText') },
					].map((f) => (
						<Grid key={f.title} size={{ xs: 12, md: 4 }}>
							<Card sx={{ p: 3, height: '100%', boxShadow: '0 10px 30px rgba(15,27,61,.10)', border: 0 }}>
								<Box sx={{ width: 44, height: 44, borderRadius: 2, bgcolor: 'tint.main', color: 'primary.main', display: 'grid', placeItems: 'center', mb: 1.5 }}>{f.icon}</Box>
								<Typography variant="h6">{f.title}</Typography>
								<Typography color="text.secondary" sx={{ mt: 0.5 }}>{f.text}</Typography>
							</Card>
						</Grid>
					))}
				</Grid>
			</Container>

			<Container maxWidth="lg" sx={{ mt: 8 }}>
				{/* CATEGORIES */}
				<SectionTitle title={t('home.byRole')} />
				<Stack direction="row" flexWrap="wrap" gap={1.25} sx={{ mb: 8 }}>
					{CATEGORIES.map((c) => (
						<Button key={c} component={RouterLink} to={`/jobs?category=${c}`} variant="outlined" sx={{ borderColor: 'divider', color: 'text.primary', bgcolor: 'background.paper', px: 2.5, py: 1, borderRadius: 3, '&:hover': { borderColor: 'primary.main', bgcolor: 'tint.main' } }}>
							{label(c)}
						</Button>
					))}
				</Stack>

				{/* LATEST JOBS */}
				<SectionTitle
					title={t('home.latest')}
					subtitle={jobs.data ? t('home.openPositions', { n: totalOf(jobs.data) }) : undefined}
					action={<Button component={RouterLink} to="/jobs" endIcon={<ArrowForwardRoundedIcon />}>{t('home.allJobs')}</Button>}
				/>
				<Grid container spacing={2}>
					{jobs.loading && !jobs.data
						? [0, 1, 2, 3].map((i) => (
								<Grid key={i} size={{ xs: 12, md: 6 }}>
									<Skeleton variant="rounded" height={190} />
								</Grid>
							))
						: jobs.data?.list.map((j) => (
								<Grid key={j._id} size={{ xs: 12, md: 6 }}>
									<JobCard job={j} />
								</Grid>
							))}
				</Grid>
				{jobs.error && <Typography color="error" sx={{ mt: 2 }}>{jobs.error}</Typography>}

				{/* COMPANIES */}
				<Box sx={{ mt: 8 }}>
					<SectionTitle title={t('home.companiesHiring')} action={<Button component={RouterLink} to="/companies" endIcon={<ArrowForwardRoundedIcon />}>{t('home.allCompanies')}</Button>} />
					<Grid container spacing={2}>
						{companies.data?.list.map((c) => (
							<Grid key={c._id} size={{ xs: 6, sm: 4, md: 3 }}>
								<Card component={RouterLink} to={`/members/${c._id}`} sx={{ p: 2.5, display: 'block', textDecoration: 'none', height: '100%', '&:hover': { borderColor: 'primary.main' } }}>
									<MemberAvatar member={c} square size={48} />
									<Typography fontWeight={700} sx={{ mt: 1.5 }} color="text.primary">{displayName(c)}</Typography>
									<Typography variant="body2" color="text.secondary">
										{[c.companyIndustry, label(c.memberLocation)].filter(Boolean).join(' · ')}
									</Typography>
									<Typography variant="body2" sx={{ mt: 1, color: 'primary.main', fontWeight: 700 }}>
										{tp('home.openJobs', c.memberJobs ?? 0)}
									</Typography>
								</Card>
							</Grid>
						))}
					</Grid>
				</Box>

				{/* COMMUNITY + CTA */}
				<Grid container spacing={3} sx={{ mt: 6 }}>
					<Grid size={{ xs: 12, md: 7 }}>
						<SectionTitle title={t('home.fromCommunity')} action={<Button component={RouterLink} to="/community" endIcon={<ArrowForwardRoundedIcon />}>{t('nav.community')}</Button>} />
						<Stack gap={1.5}>
							{posts.data?.list.map((p) => (
								<Card key={p._id} component={RouterLink} to={`/community/${p._id}`} sx={{ p: 2, textDecoration: 'none', '&:hover': { borderColor: 'primary.main' } }}>
									<Typography variant="body2" color="secondary" fontWeight={700}>{label(p.articleCategory)}</Typography>
									<Typography fontWeight={700} color="text.primary">{p.articleTitle}</Typography>
									<Typography variant="body2" color="text.secondary">
										{displayName(p.memberData)} · {t('home.postStats', { comments: p.articleComments, likes: p.articleLikes })}
									</Typography>
								</Card>
							))}
						</Stack>
					</Grid>
					<Grid size={{ xs: 12, md: 5 }}>
						<Card sx={{ p: 4, bgcolor: colors.navy, color: '#fff', border: 0, height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
							<Typography variant="h4">{t('home.ctaTitle')}</Typography>
							<Typography sx={{ mt: 1.5, color: 'rgba(255,255,255,.75)' }}>
								{t('home.ctaText')}
							</Typography>
							<Box sx={{ mt: 3 }}>
								{member?.memberType === 'COMPANY' ? (
									<Button variant="contained" color="secondary" size="large" onClick={() => navigate('/post-job')}>{t('nav.postJob')}</Button>
								) : (
									<Button variant="contained" color="secondary" size="large" onClick={() => (member ? navigate('/talent') : openAuth('signup'))}>
										{member ? t('home.ctaBrowse') : t('home.ctaCreate')}
									</Button>
								)}
							</Box>
						</Card>
					</Grid>
				</Grid>
			</Container>
		</>
	);
}
