import { Autocomplete, Box, Button, Chip, Divider, FormControlLabel, MenuItem, Slider, Stack, Switch, TextField, Typography } from '@mui/material';
import { CATEGORIES, KOREAN_LEVELS, label, LEVELS, LOCATIONS, SKILLS, WORK_MODES, koreanLabel } from '../lib/labels';
import { t } from '../i18n';

export interface JobFilterState {
	text: string;
	categoryList: string[];
	locationList: string[];
	workModeList: string[];
	levelList: string[];
	skillList: string[];
	visaSponsor: boolean;
	myKoreanLevel: string;
	salary: [number, number];
}

export const EMPTY_FILTERS: JobFilterState = {
	text: '',
	categoryList: [],
	locationList: [],
	workModeList: [],
	levelList: [],
	skillList: [],
	visaSponsor: false,
	myKoreanLevel: '',
	salary: [0, 150],
};

/** Turns the UI state into the API's search input */
export const toSearch = (f: JobFilterState) => {
	const s: Record<string, unknown> = {};
	if (f.text.trim()) s.text = f.text.trim();
	if (f.categoryList.length) s.categoryList = f.categoryList;
	if (f.locationList.length) s.locationList = f.locationList;
	if (f.workModeList.length) s.workModeList = f.workModeList;
	if (f.levelList.length) s.levelList = f.levelList;
	if (f.skillList.length) s.skillList = f.skillList;
	if (f.visaSponsor) s.visaSponsor = true;
	if (f.myKoreanLevel) s.myKoreanLevel = f.myKoreanLevel;
	if (f.salary[0] > 0 || f.salary[1] < 150) s.salaryRange = { start: f.salary[0], end: f.salary[1] >= 150 ? 1000 : f.salary[1] };
	return s;
};

function ChipGroup({ options, value, onChange }: { options: string[]; value: string[]; onChange: (v: string[]) => void }) {
	return (
		<Stack direction="row" flexWrap="wrap" gap={0.75}>
			{options.map((o) => {
				const on = value.includes(o);
				return (
					<Chip
						key={o}
						label={label(o)}
						size="small"
						clickable
						onClick={() => onChange(on ? value.filter((v) => v !== o) : [...value, o])}
						color={on ? 'primary' : 'default'}
						variant={on ? 'filled' : 'outlined'}
					/>
				);
			})}
		</Stack>
	);
}

export function JobFilters({ value, onChange }: { value: JobFilterState; onChange: (v: JobFilterState) => void }) {
	const set = <K extends keyof JobFilterState>(key: K, v: JobFilterState[K]) => onChange({ ...value, [key]: v });
	const isDirty = JSON.stringify(value) !== JSON.stringify(EMPTY_FILTERS);

	return (
		<Box sx={{ bgcolor: 'background.paper', border: 1, borderColor: 'divider', borderRadius: 3, p: 2.5 }}>
			<Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 2 }}>
				<Typography variant="h6">{t('jobs.filters')}</Typography>
				{isDirty && (
					<Button size="small" onClick={() => onChange(EMPTY_FILTERS)}>
						{t('filters.clearAll')}
					</Button>
				)}
			</Stack>
			<Stack gap={2.5} divider={<Divider />}>
				<Box sx={{ p: 1.5, borderRadius: 2, bgcolor: 'good.main' }}>
					<FormControlLabel
						control={<Switch checked={value.visaSponsor} onChange={(e) => set('visaSponsor', e.target.checked)} color="success" />}
						label={<Typography fontWeight={700}>{t('filters.visa')}</Typography>}
					/>
					<TextField
						select
						fullWidth
						label={t('filters.myKorean')}
						value={value.myKoreanLevel}
						onChange={(e) => set('myKoreanLevel', e.target.value)}
						sx={{ mt: 1.5, bgcolor: 'background.paper', borderRadius: 1 }}
						helperText={t('filters.myKoreanHelp')}
					>
						<MenuItem value="">{t('common.showAll')}</MenuItem>
						{KOREAN_LEVELS.map((k) => (
							<MenuItem key={k} value={k}>
								{k === 'NONE' ? t('filters.noneEnglish') : koreanLabel(k)}
							</MenuItem>
						))}
					</TextField>
				</Box>
				<Box>
					<Typography fontWeight={700} sx={{ mb: 1 }}>{t('filters.role')}</Typography>
					<ChipGroup options={CATEGORIES} value={value.categoryList} onChange={(v) => set('categoryList', v)} />
				</Box>
				<Box>
					<Typography fontWeight={700} sx={{ mb: 1 }}>{t('filters.stack')}</Typography>
					<Autocomplete
						multiple
						disableCloseOnSelect
						size="small"
						options={SKILLS}
						getOptionLabel={(o: string) => label(o)}
						value={value.skillList}
						onChange={(_, v) => set('skillList', v)}
						renderInput={(params) => <TextField {...params} placeholder={value.skillList.length ? '' : t('filters.stackPlaceholder')} />}
						renderTags={(tags, getTagProps) => tags.map((t, i) => <Chip {...getTagProps({ index: i })} key={t} size="small" label={label(t)} />)}
					/>
				</Box>
				<Box>
					<Typography fontWeight={700} sx={{ mb: 1 }}>{t('filters.location')}</Typography>
					<ChipGroup options={LOCATIONS} value={value.locationList} onChange={(v) => set('locationList', v)} />
				</Box>
				<Box>
					<Typography fontWeight={700} sx={{ mb: 1 }}>{t('filters.workMode')}</Typography>
					<ChipGroup options={WORK_MODES} value={value.workModeList} onChange={(v) => set('workModeList', v)} />
				</Box>
				<Box>
					<Typography fontWeight={700} sx={{ mb: 1 }}>{t('filters.level')}</Typography>
					<ChipGroup options={LEVELS} value={value.levelList} onChange={(v) => set('levelList', v)} />
				</Box>
				<Box>
					<Typography fontWeight={700}>{t('filters.salary')}</Typography>
					<Typography variant="body2" color="text.secondary">
						₩{value.salary[0]}M – {value.salary[1] >= 150 ? '₩150M+' : `₩${value.salary[1]}M`}
					</Typography>
					<Slider
						value={value.salary}
						onChange={(_, v) => set('salary', v as [number, number])}
						min={0}
						max={150}
						step={5}
						sx={{ mt: 1 }}
					/>
				</Box>
			</Stack>
		</Box>
	);
}
