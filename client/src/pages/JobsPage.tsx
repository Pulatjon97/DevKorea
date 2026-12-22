import { Box, Button, Container, Drawer, MenuItem, Skeleton, Stack, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import TuneRoundedIcon from '@mui/icons-material/TuneRounded';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { useAuth } from '../auth/AuthContext';
import { t, tp } from '../i18n';
import { EmptyState, ErrorState, Pager } from '../components/Bits';
import { EMPTY_FILTERS, JobFilters, JobFilterState, toSearch } from '../components/JobFilters';
import { JobCard } from '../components/JobCard';
import { useAsync } from '../lib/useAsync';
import { Job, Paged, totalOf } from '../lib/types';

const sorts = () => [
	{ value: 'createdAt', label: t('jobs.sortNewest') },
	{ value: 'jobSalaryMax', label: t('jobs.sortSalary') },
	{ value: 'jobRank', label: t('jobs.sortPopular') },
	{ value: 'jobDeadline', label: t('jobs.sortDeadline') },
];
const LIMIT = 10;

/** Reads quick filters from the URL (links from the home page) */
const fromParams = (params: URLSearchParams): JobFilterState => ({
	...EMPTY_FILTERS,
	text: params.get('text') ?? '',
	locationList: params.get('location') ? [params.get('location')!] : [],
	categoryList: params.get('category') ? [params.get('category')!] : [],
	workModeList: params.get('mode') ? [params.get('mode')!] : [],
	visaSponsor: params.get('visa') === '1',
	myKoreanLevel: params.get('korean') ?? '',
});

export default function JobsPage() {
	const { member } = useAuth();
	const [params] = useSearchParams();
	const [filters, setFilters] = useState<JobFilterState>(() => fromParams(params));
	const [debounced, setDebounced] = useState(filters);
	const [sort, setSort] = useState('createdAt');
	const [page, setPage] = useState(1);
	const [drawer, setDrawer] = useState(false);

	useEffect(() => {
		setFilters(fromParams(params));
	}, [params]);

	// wait until the user stops typing / dragging before searching
	useEffect(() => {
		const t = setTimeout(() => {
			setDebounced(filters);
			setPage(1);
		}, 350);
		return () => clearTimeout(t);
	}, [filters]);

	const search = useMemo(() => toSearch(debounced), [debounced]);
	const direction = sort === 'jobDeadline' ? 'ASC' : 'DESC';

	const { data, loading, error, reload, setData } = useAsync(
		() => gql<{ getJobs: Paged<Job> }>(Q.jobs, { input: { page, limit: LIMIT, sort, direction, search } }).then((d) => d.getJobs),
		[JSON.stringify(search), sort, page, member?._id],
	);

	const total = totalOf(data);
	const filterPanel = <JobFilters value={filters} onChange={setFilters} />;

	return (
		<Container maxWidth="lg" sx={{ py: 5 }}>
			<Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'flex-end' }} gap={2} sx={{ mb: 3 }}>
				<Box>
					<Typography variant="h3">{t('jobs.title')}</Typography>
					<Typography color="text.secondary" sx={{ mt: 0.5 }}>
						{loading && !data ? t('jobs.searching') : tp('jobs.count', total)}
					</Typography>
				</Box>
				<Stack direction="row" gap={1}>
					<Button variant="outlined" startIcon={<TuneRoundedIcon />} onClick={() => setDrawer(true)} sx={{ display: { md: 'none' } }}>
						{t('jobs.filters')}
					</Button>
					<TextField select label={t('jobs.sortBy')} value={sort} onChange={(e) => setSort(e.target.value)} sx={{ minWidth: 180, bgcolor: 'background.paper' }}>
						{sorts().map((s) => (
							<MenuItem key={s.value} value={s.value}>{s.label}</MenuItem>
						))}
					</TextField>
				</Stack>
			</Stack>

			<Grid container spacing={3}>
				<Grid size={{ md: 4, lg: 3.5 }} sx={{ display: { xs: 'none', md: 'block' } }}>
					<Box sx={{ position: 'sticky', top: 88 }}>{filterPanel}</Box>
				</Grid>
				<Grid size={{ xs: 12, md: 8, lg: 8.5 }}>
					<TextField
						fullWidth
						placeholder={t('jobs.searchTitles')}
						value={filters.text}
						onChange={(e) => setFilters({ ...filters, text: e.target.value })}
						sx={{ mb: 2, bgcolor: 'background.paper' }}
					/>
					{error ? (
						<ErrorState message={error} onRetry={reload} />
					) : loading && !data ? (
						<Stack gap={2}>{[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={180} />)}</Stack>
					) : total === 0 ? (
						<EmptyState
							title={t('jobs.noResults')}
							text={t('jobs.noResultsText')}
							action={<Button variant="outlined" onClick={() => setFilters(EMPTY_FILTERS)}>{t('jobs.clearFilters')}</Button>}
						/>
					) : (
						<Stack gap={2} sx={{ opacity: loading ? 0.6 : 1, transition: 'opacity .15s' }}>
							{data?.list.map((job) => (
								<JobCard
									key={job._id}
									job={job}
									onChange={(updated) => setData((d) => (d ? { ...d, list: d.list.map((j) => (j._id === updated._id ? updated : j)) } : d))}
								/>
							))}
						</Stack>
					)}
					<Pager page={page} total={total} limit={LIMIT} onChange={setPage} />
				</Grid>
			</Grid>

			<Drawer anchor="left" open={drawer} onClose={() => setDrawer(false)} slotProps={{ paper: { sx: { width: 340, p: 1.5, bgcolor: 'background.default' } } }}>
				{filterPanel}
				<Button variant="contained" sx={{ mt: 2 }} onClick={() => setDrawer(false)}>
					{tp('jobs.show', total)}
				</Button>
			</Drawer>
		</Container>
	);
}
