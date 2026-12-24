import { Autocomplete, Box, Card, Chip, Container, FormControlLabel, Skeleton, Stack, Switch, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import FlightTakeoffRoundedIcon from '@mui/icons-material/FlightTakeoffRounded';
import { useEffect, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { t } from '../i18n';
import { EmptyState, ErrorState, MemberAvatar, Pager, SkillChips } from '../components/Bits';
import { displayName, koreanLabel, label, SKILLS } from '../lib/labels';
import { useAsync } from '../lib/useAsync';
import { Member, Paged, totalOf } from '../lib/types';

const LIMIT = 12;

/** Talent search: companies (and anyone) can browse developers, and narrow down to those open to work */
export default function TalentPage() {
	const [text, setText] = useState('');
	const [q, setQ] = useState('');
	const [skills, setSkills] = useState<string[]>([]);
	const [openOnly, setOpenOnly] = useState(false); // show everyone first; new accounts have not set this yet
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
		if (skills.length) search.skillList = skills;
		if (openOnly) search.openToWork = true;
		return gql<{ getDevelopers: Paged<Member> }>(Q.developers, { input: { page, limit: LIMIT, sort: 'memberRank', direction: 'DESC', search } }).then((d) => d.getDevelopers);
	}, [q, skills.join(','), openOnly, page]);

	return (
		<Container maxWidth="lg" sx={{ py: 5 }}>
			<Typography variant="h3">{t('talent.title')}</Typography>
			<Typography color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>{t('talent.subtitle')}</Typography>
			<Stack direction={{ xs: 'column', md: 'row' }} gap={2} sx={{ mb: 3 }}>
				<TextField fullWidth placeholder={t('talent.search')} value={text} onChange={(e) => setText(e.target.value)} sx={{ bgcolor: 'background.paper' }} />
				<Autocomplete
					multiple
					disableCloseOnSelect
					fullWidth
					size="small"
					options={SKILLS}
					getOptionLabel={(o: string) => label(o)}
					value={skills}
					onChange={(_, v) => {
						setSkills(v);
						setPage(1);
					}}
					renderInput={(params) => <TextField {...params} placeholder={skills.length ? '' : t('talent.skills')} sx={{ bgcolor: 'background.paper' }} />}
					renderTags={(tags, getTagProps) => tags.map((t, i) => <Chip {...getTagProps({ index: i })} key={t} size="small" label={label(t)} />)}
				/>
				<FormControlLabel sx={{ whiteSpace: 'nowrap' }} control={<Switch checked={openOnly} onChange={(e) => setOpenOnly(e.target.checked)} />} label={t('talent.openToWork')} />
			</Stack>
			{error ? (
				<ErrorState message={error} onRetry={reload} />
			) : loading && !data ? (
				<Grid container spacing={2}>{[0, 1, 2].map((i) => <Grid key={i} size={{ xs: 12, md: 4 }}><Skeleton variant="rounded" height={200} /></Grid>)}</Grid>
			) : totalOf(data) === 0 ? (
				<EmptyState title={t('talent.none')} text={t('talent.noneText')} />
			) : (
				<Grid container spacing={2}>
					{data?.list.map((m) => (
						<Grid key={m._id} size={{ xs: 12, sm: 6, md: 4 }}>
							<Card component={RouterLink} to={`/members/${m._id}`} sx={{ p: 3, display: 'block', height: '100%', textDecoration: 'none', '&:hover': { borderColor: 'primary.main' } }}>
								<Stack direction="row" gap={2} alignItems="center">
									<MemberAvatar member={m} size={52} />
									<Box sx={{ minWidth: 0 }}>
										<Typography variant="h6" color="text.primary" noWrap>{displayName(m)}</Typography>
										<Typography variant="body2" color="text.secondary" noWrap>{m.memberTitle || t('role.DEVELOPER')}</Typography>
									</Box>
								</Stack>
								<Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 2 }}>
									{m.memberOpenToWork && <Chip size="small" label={t('talent.openToWork')} color="success" />}
									<Chip size="small" label={t('common.years', { n: m.memberExperience ?? 0 })} />
									{m.memberKoreanLevel && <Chip size="small" label={koreanLabel(m.memberKoreanLevel)} />}
									{m.memberNeedsVisa && <Chip size="small" icon={<FlightTakeoffRoundedIcon />} label={t('talent.needsVisa')} variant="outlined" />}
								</Stack>
								<Box sx={{ mt: 2 }}><SkillChips skills={m.memberSkills} levels={m.memberSkillLevels} max={5} /></Box>
							</Card>
						</Grid>
					))}
				</Grid>
			)}
			<Pager page={page} total={totalOf(data)} limit={LIMIT} onChange={setPage} />
		</Container>
	);
}
