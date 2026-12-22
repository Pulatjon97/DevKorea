import { Box, Card, Chip, Container, Skeleton, Stack, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { t, tp } from '../i18n';
import { EmptyState, ErrorState, MemberAvatar, Pager } from '../components/Bits';
import { COMPANY_SIZES, displayName, label, LOCATIONS } from '../lib/labels';
import { useAsync } from '../lib/useAsync';
import { Member, Paged, totalOf } from '../lib/types';

const LIMIT = 12;

export default function CompaniesPage() {
	const [text, setText] = useState('');
	const [q, setQ] = useState('');
	const [location, setLocation] = useState('');
	const [size, setSize] = useState('');
	const [page, setPage] = useState(1);

	useEffect(() => {
		const t = setTimeout(() => {
			setQ(text.trim());
			setPage(1);
		}, 350);
		return () => clearTimeout(t);
	}, [text]);

	const { data, loading, error, reload } = useAsync(() => {
		const search: Record<string, unknown> = {};
		if (q) search.text = q;
		if (location) search.locationList = [location];
		if (size) search.sizeList = [size];
		return gql<{ getCompanies: Paged<Member> }>(Q.companies, { input: { page, limit: LIMIT, sort: 'memberJobs', direction: 'DESC', search } }).then((d) => d.getCompanies);
	}, [q, location, size, page]);

	const pick = (value: string, current: string, set: (v: string) => void) => {
		set(current === value ? '' : value);
		setPage(1);
	};

	return (
		<Container maxWidth="lg" sx={{ py: 5 }}>
			<Typography variant="h3">{t('companies.title')}</Typography>
			<Typography color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>{t('companies.subtitle')}</Typography>
			<TextField fullWidth placeholder={t('companies.search')} value={text} onChange={(e) => setText(e.target.value)} sx={{ bgcolor: 'background.paper', mb: 2 }} />
			<Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mb: 1 }}>
				{LOCATIONS.map((l) => (
					<Chip key={l} size="small" label={label(l)} clickable onClick={() => pick(l, location, setLocation)} color={location === l ? 'primary' : 'default'} />
				))}
			</Stack>
			<Stack direction="row" gap={0.75} flexWrap="wrap" sx={{ mb: 3 }}>
				{COMPANY_SIZES.map((s) => (
					<Chip key={s} size="small" label={label(s)} variant="outlined" clickable onClick={() => pick(s, size, setSize)} color={size === s ? 'primary' : 'default'} />
				))}
			</Stack>
			{error ? (
				<ErrorState message={error} onRetry={reload} />
			) : loading && !data ? (
				<Grid container spacing={2}>{[0, 1, 2, 3, 4, 5].map((i) => <Grid key={i} size={{ xs: 12, sm: 6, md: 4 }}><Skeleton variant="rounded" height={170} /></Grid>)}</Grid>
			) : totalOf(data) === 0 ? (
				<EmptyState title={t('companies.none')} text={t('companies.noneText')} />
			) : (
				<Grid container spacing={2}>
					{data?.list.map((c) => (
						<Grid key={c._id} size={{ xs: 12, sm: 6, md: 4 }}>
							<Card component={RouterLink} to={`/members/${c._id}`} sx={{ p: 3, display: 'block', height: '100%', textDecoration: 'none', '&:hover': { borderColor: 'primary.main' } }}>
								<Stack direction="row" gap={2} alignItems="center">
									<MemberAvatar member={c} square size={56} />
									<Box>
										<Typography variant="h6" color="text.primary">{displayName(c)}</Typography>
										<Typography variant="body2" color="text.secondary">
											{[c.companyIndustry, label(c.memberLocation), label(c.companySize)].filter(Boolean).join(' · ')}
										</Typography>
									</Box>
								</Stack>
								{c.memberDesc && (
									<Typography variant="body2" color="text.secondary" sx={{ mt: 2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
										{c.memberDesc}
									</Typography>
								)}
								<Stack direction="row" gap={2} sx={{ mt: 2 }}>
									<Typography variant="body2" sx={{ color: 'primary.main', fontWeight: 700 }}>{tp('home.openJobs', c.memberJobs ?? 0)}</Typography>
									<Typography variant="body2" color="text.secondary">{t('companies.followers', { n: c.memberFollowers ?? 0 })}</Typography>
								</Stack>
							</Card>
						</Grid>
					))}
				</Grid>
			)}
			<Pager page={page} total={totalOf(data)} limit={LIMIT} onChange={setPage} />
		</Container>
	);
}
