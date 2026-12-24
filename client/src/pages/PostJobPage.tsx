import { Alert, Autocomplete, Box, Button, Card, Chip, Container, FormControlLabel, MenuItem, Stack, Switch, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import { FormEvent, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { useAuth } from '../auth/AuthContext';
import { t } from '../i18n';
import { CATEGORIES, JOB_TYPES, KOREAN_LEVELS, koreanLabel, label, LEVELS, LOCATIONS, SKILLS, WORK_MODES } from '../lib/labels';
import { useToast } from '../lib/toast';
import { Job } from '../lib/types';

const EMPTY = {
	jobTitle: '',
	jobType: 'FULL_TIME',
	jobCategory: 'BACKEND',
	jobLevel: 'JUNIOR',
	jobLocation: 'SEOUL',
	jobWorkMode: 'HYBRID',
	jobDesc: '',
	jobAddress: '',
	jobSkills: [] as string[],
	jobBenefits: [] as string[],
	jobSalaryMin: 40,
	jobSalaryMax: 60,
	jobExperienceMin: 1,
	jobKoreanLevel: 'NONE',
	jobVisaSponsor: true,
	jobDeadline: '',
};

/** Create a job, or edit one when the URL has an id */
export default function PostJobPage() {
	const { id } = useParams();
	const navigate = useNavigate();
	const toast = useToast();
	const { member } = useAuth();
	const [form, setForm] = useState(EMPTY);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		if (!id) {
			setForm(EMPTY);
			return;
		}
		gql<{ getJob: Job }>(Q.job, { id })
			.then(({ getJob: j }) =>
				setForm({
					jobTitle: j.jobTitle,
					jobType: j.jobType,
					jobCategory: j.jobCategory,
					jobLevel: j.jobLevel,
					jobLocation: j.jobLocation,
					jobWorkMode: j.jobWorkMode,
					jobDesc: j.jobDesc,
					jobAddress: j.jobAddress ?? '',
					jobSkills: j.jobSkills,
					jobBenefits: j.jobBenefits,
					jobSalaryMin: j.jobSalaryMin,
					jobSalaryMax: j.jobSalaryMax,
					jobExperienceMin: j.jobExperienceMin,
					jobKoreanLevel: j.jobKoreanLevel,
					jobVisaSponsor: j.jobVisaSponsor,
					jobDeadline: j.jobDeadline ? j.jobDeadline.slice(0, 10) : '',
				}),
			)
			.catch((err) => setError(err.message));
	}, [id]);

	const set = <K extends keyof typeof EMPTY>(key: K, value: (typeof EMPTY)[K]) => setForm((f) => ({ ...f, [key]: value }));

	const submit = async (e: FormEvent) => {
		e.preventDefault();
		setError(null);
		if (!form.jobSkills.length) return setError(t('post.pickSkill'));
		setBusy(true);
		const input: Record<string, unknown> = {
			...form,
			jobSalaryMin: Number(form.jobSalaryMin),
			jobSalaryMax: Number(form.jobSalaryMax),
			jobExperienceMin: Number(form.jobExperienceMin),
			jobAddress: form.jobAddress.trim() || undefined,
			// end of the chosen day, Korea time
			jobDeadline: form.jobDeadline ? new Date(`${form.jobDeadline}T23:59:59+09:00`).toISOString() : undefined,
		};
		try {
			if (id) {
				await gql(member?.memberType === 'ADMIN' ? Q.updateJobByAdmin : Q.updateJob, { input: { ...input, _id: id } });
				toast(t('post.updated'));
				navigate(`/jobs/${id}`);
			} else {
				const d = await gql<{ createJob: { _id: string } }>(Q.createJob, { input });
				toast(t('post.live'));
				navigate(`/jobs/${d.createJob._id}`);
			}
		} catch (err) {
			setError((err as Error).message);
		} finally {
			setBusy(false);
		}
	};

	const select = (key: keyof typeof EMPTY, title: string, options: readonly string[], fmt = label) => (
		<TextField select fullWidth label={title} value={form[key]} onChange={(e) => set(key, e.target.value as never)}>
			{options.map((o) => <MenuItem key={o} value={o}>{fmt(o)}</MenuItem>)}
		</TextField>
	);

	return (
		<Container maxWidth="md" sx={{ py: 5 }}>
			<Typography variant="h3">{id ? t('post.titleEdit') : t('post.titleNew')}</Typography>
			<Typography color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
				{t('post.subtitle')}
			</Typography>
			<Card component="form" onSubmit={submit} sx={{ p: { xs: 3, md: 4 } }}>
				<Stack gap={3}>
					<TextField label={t('post.jobTitle')} placeholder={t('post.jobTitlePlaceholder')} value={form.jobTitle} onChange={(e) => set('jobTitle', e.target.value)} required inputProps={{ minLength: 5, maxLength: 100 }} />
					<Grid container spacing={2}>
						<Grid size={{ xs: 12, sm: 4 }}>{select('jobCategory', t('post.role'), CATEGORIES)}</Grid>
						<Grid size={{ xs: 6, sm: 4 }}>{select('jobLevel', t('post.level'), LEVELS)}</Grid>
						<Grid size={{ xs: 6, sm: 4 }}>{select('jobType', t('post.type'), JOB_TYPES)}</Grid>
						<Grid size={{ xs: 6, sm: 4 }}>{select('jobLocation', t('post.city'), LOCATIONS)}</Grid>
						<Grid size={{ xs: 6, sm: 4 }}>{select('jobWorkMode', t('post.workMode'), WORK_MODES)}</Grid>
						<Grid size={{ xs: 12, sm: 4 }}>
							<TextField fullWidth type="date" label={t('post.deadline')} value={form.jobDeadline} onChange={(e) => set('jobDeadline', e.target.value)} slotProps={{ inputLabel: { shrink: true } }} />
						</Grid>
					</Grid>
					<TextField
						label={t('post.description')}
						multiline
						minRows={8}
						value={form.jobDesc}
						onChange={(e) => set('jobDesc', e.target.value)}
						required
						helperText={t('post.descHelp', { n: form.jobDesc.trim().length })}
						inputProps={{ maxLength: 5000 }}
					/>
					<Autocomplete
						multiple
						disableCloseOnSelect
						options={SKILLS}
						getOptionLabel={(o: string) => label(o)}
						value={form.jobSkills}
						onChange={(_, v) => set('jobSkills', v.slice(0, 15))}
						renderInput={(params) => <TextField {...params} label={t('post.stack')} placeholder={t('post.addSkills')} />}
						renderTags={(tags, getTagProps) => tags.map((t, i) => <Chip {...getTagProps({ index: i })} key={t} label={label(t)} size="small" />)}
					/>
					<Box sx={{ p: 2.5, borderRadius: 3, bgcolor: 'soft.main' }}>
						<Typography fontWeight={700} sx={{ mb: 2 }}>{t('post.salaryReq')}</Typography>
						<Grid container spacing={2}>
							<Grid size={{ xs: 6, sm: 3 }}>
								<TextField fullWidth type="number" label={t('post.minSalary')} value={form.jobSalaryMin} onChange={(e) => set('jobSalaryMin', Number(e.target.value))} required inputProps={{ min: 0, max: 1000 }} sx={{ bgcolor: 'background.paper' }} />
							</Grid>
							<Grid size={{ xs: 6, sm: 3 }}>
								<TextField fullWidth type="number" label={t('post.maxSalary')} value={form.jobSalaryMax} onChange={(e) => set('jobSalaryMax', Number(e.target.value))} required inputProps={{ min: 0, max: 1000 }} sx={{ bgcolor: 'background.paper' }} />
							</Grid>
							<Grid size={{ xs: 6, sm: 3 }}>
								<TextField fullWidth type="number" label={t('post.minExp')} value={form.jobExperienceMin} onChange={(e) => set('jobExperienceMin', Number(e.target.value))} inputProps={{ min: 0, max: 30 }} sx={{ bgcolor: 'background.paper' }} />
							</Grid>
							<Grid size={{ xs: 6, sm: 3 }}>
								<TextField select fullWidth label={t('post.koreanNeeded')} value={form.jobKoreanLevel} onChange={(e) => set('jobKoreanLevel', e.target.value)} sx={{ bgcolor: 'background.paper' }}>
									{KOREAN_LEVELS.map((k) => <MenuItem key={k} value={k}>{koreanLabel(k)}</MenuItem>)}
								</TextField>
							</Grid>
						</Grid>
						<FormControlLabel sx={{ mt: 1.5 }} control={<Switch checked={form.jobVisaSponsor} onChange={(e) => set('jobVisaSponsor', e.target.checked)} color="success" />} label={t('post.visa')} />
					</Box>
					<Autocomplete
						multiple
						disableCloseOnSelect
						freeSolo
						options={['E-7 visa sponsorship', 'Relocation support', 'Korean classes', 'Flexible hours', 'Remote days', 'Meal allowance', 'Stock options', 'Housing support']}
						value={form.jobBenefits}
						onChange={(_, v) => set('jobBenefits', (v as string[]).slice(0, 20))}
						renderInput={(params) => <TextField {...params} label={t('post.benefits')} placeholder={t('post.benefitsPlaceholder')} />}
						renderTags={(tags, getTagProps) => tags.map((t, i) => <Chip {...getTagProps({ index: i })} key={t} label={t} size="small" />)}
					/>
					<TextField label={t('post.address')} value={form.jobAddress} onChange={(e) => set('jobAddress', e.target.value)} />
					{error && <Alert severity="error">{error}</Alert>}
					<Stack direction="row" justifyContent="flex-end" gap={1}>
						<Button onClick={() => navigate(-1)}>{t('common.cancel')}</Button>
						<Button type="submit" variant="contained" color="secondary" size="large" disabled={busy}>
							{busy ? t('common.saving') : id ? t('post.saveChanges') : t('post.publish')}
						</Button>
					</Stack>
				</Stack>
			</Card>
		</Container>
	);
}
