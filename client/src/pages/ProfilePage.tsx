import { Alert, Autocomplete, Box, Button, Card, Chip, Container, FormControlLabel, MenuItem, Stack, Switch, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined';
import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { gql, uploadImage } from '../api/client';
import { Q } from '../api/queries';
import { t } from '../i18n';
import { useAuth } from '../auth/AuthContext';
import { MemberAvatar } from '../components/Bits';
import { COMPANY_SIZES, KOREAN_LEVELS, koreanLabel, label, LOCATIONS, SKILLS } from '../lib/labels';
import { useToast } from '../lib/toast';
import { Member } from '../lib/types';

const FIELDS = [
	'memberNick', 'memberFullName', 'memberEmail', 'memberPhone', 'memberDesc', 'memberLocation', 'memberImage', 'memberTitle', 'memberSkills',
	'memberExperience', 'memberKoreanLevel', 'memberOpenToWork', 'memberNeedsVisa', 'memberGithub', 'memberPortfolio',
	'companyName', 'companySize', 'companyWebsite', 'companyIndustry',
] as const;

export default function ProfilePage() {
	const { member, setMember } = useAuth();
	const toast = useToast();
	const [form, setForm] = useState<Partial<Member>>({});
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const isCompany = member?.memberType === 'COMPANY';

	useEffect(() => {
		if (member) setForm(Object.fromEntries(FIELDS.map((f) => [f, member[f] ?? (f === 'memberSkills' ? [] : '')])) as Partial<Member>);
	}, [member]);

	const set = (key: keyof Member, value: unknown) => setForm((f) => ({ ...f, [key]: value }));
	const text = (key: keyof Member) => (e: ChangeEvent<HTMLInputElement>) => set(key, e.target.value);

	const upload = async (e: ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (!file) return;
		try {
			const path = await uploadImage(file, 'member');
			set('memberImage', path);
			toast(t('profile.uploaded'), 'info');
		} catch (err) {
			toast((err as Error).message, 'error');
		}
	};

	const submit = async (e: FormEvent) => {
		e.preventDefault();
		setBusy(true);
		setError(null);
		// send only filled-in fields that changed; empty strings would fail URL / email validation
		const input: Record<string, unknown> = {};
		for (const key of FIELDS) {
			const value = form[key];
			if (value === '' || value === undefined || value === null) continue;
			if (JSON.stringify(value) !== JSON.stringify(member?.[key])) input[key] = key === 'memberExperience' ? Number(value) : value;
		}
		if (!isCompany) ['companyName', 'companySize', 'companyWebsite', 'companyIndustry'].forEach((k) => delete input[k]);
		try {
			if (Object.keys(input).length) {
				const d = await gql<{ updateMember: Member }>(Q.updateMember, { input });
				setMember(d.updateMember);
			}
			toast(t('profile.saved'));
		} catch (err) {
			setError((err as Error).message);
		} finally {
			setBusy(false);
		}
	};

	if (!member) return null;

	return (
		<Container maxWidth="md" sx={{ py: 5 }}>
			<Typography variant="h3">{isCompany ? t('profile.titleCompany') : t('profile.titleDeveloper')}</Typography>
			<Typography color="text.secondary" sx={{ mt: 0.5, mb: 3 }}>
				{isCompany ? t('profile.subCompany') : t('profile.subDeveloper')}
			</Typography>
			<Card component="form" onSubmit={submit} sx={{ p: { xs: 3, md: 4 } }}>
				<Stack gap={3}>
					<Stack direction="row" gap={2.5} alignItems="center">
						<MemberAvatar member={{ ...member, ...form } as Member} size={80} square={isCompany} />
						<Button component="label" variant="outlined" startIcon={<PhotoCameraOutlinedIcon />}>
							{isCompany ? t('profile.uploadLogo') : t('profile.uploadPhoto')}
							<input hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} />
						</Button>
					</Stack>

					{isCompany && (
						<Grid container spacing={2}>
							<Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label={t('auth.companyName')} value={form.companyName ?? ''} onChange={text('companyName')} /></Grid>
							<Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label={t('profile.industry')} placeholder={t('profile.industryPlaceholder')} value={form.companyIndustry ?? ''} onChange={text('companyIndustry')} /></Grid>
							<Grid size={{ xs: 12, sm: 6 }}>
								<TextField select fullWidth label={t('profile.size')} value={form.companySize ?? ''} onChange={text('companySize')}>
									{COMPANY_SIZES.map((s) => <MenuItem key={s} value={s}>{label(s)}</MenuItem>)}
								</TextField>
							</Grid>
							<Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label={t('profile.website')} placeholder="https://…" value={form.companyWebsite ?? ''} onChange={text('companyWebsite')} /></Grid>
						</Grid>
					)}

					{!isCompany && (
						<Grid container spacing={2}>
							<Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label={t('profile.fullName')} value={form.memberFullName ?? ''} onChange={text('memberFullName')} /></Grid>
							<Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label={t('profile.title')} placeholder={t('profile.titlePlaceholder')} value={form.memberTitle ?? ''} onChange={text('memberTitle')} /></Grid>
							<Grid size={12}>
								<Autocomplete
									multiple
									options={SKILLS}
									getOptionLabel={(o: string) => label(o)}
									value={(form.memberSkills as string[]) ?? []}
									onChange={(_, v) => set('memberSkills', v.slice(0, 20))}
									renderInput={(params) => <TextField {...params} label={t('profile.skills')} />}
									renderTags={(tags, getTagProps) => tags.map((t, i) => <Chip {...getTagProps({ index: i })} key={t} size="small" label={label(t)} />)}
								/>
							</Grid>
							<Grid size={{ xs: 6, sm: 4 }}><TextField fullWidth type="number" label={t('profile.experience')} value={form.memberExperience ?? 0} onChange={text('memberExperience')} inputProps={{ min: 0, max: 50 }} /></Grid>
							<Grid size={{ xs: 6, sm: 4 }}>
								<TextField select fullWidth label={t('profile.korean')} value={form.memberKoreanLevel ?? 'NONE'} onChange={text('memberKoreanLevel')}>
									{KOREAN_LEVELS.map((k) => <MenuItem key={k} value={k}>{k === 'NONE' ? t('profile.none') : koreanLabel(k)}</MenuItem>)}
								</TextField>
							</Grid>
							<Grid size={{ xs: 12, sm: 4 }}>
								<TextField select fullWidth label={t('profile.city')} value={form.memberLocation ?? ''} onChange={text('memberLocation')}>
									{LOCATIONS.map((l) => <MenuItem key={l} value={l}>{label(l)}</MenuItem>)}
								</TextField>
							</Grid>
							<Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label={t('profile.github')} placeholder="https://github.com/…" value={form.memberGithub ?? ''} onChange={text('memberGithub')} /></Grid>
							<Grid size={{ xs: 12, sm: 6 }}><TextField fullWidth label={t('profile.portfolio')} placeholder="https://…" value={form.memberPortfolio ?? ''} onChange={text('memberPortfolio')} /></Grid>
							<Grid size={12}>
								<Stack direction={{ xs: 'column', sm: 'row' }} gap={2}>
									<FormControlLabel control={<Switch checked={!!form.memberOpenToWork} onChange={(e) => set('memberOpenToWork', e.target.checked)} color="success" />} label={t('profile.openToWork')} />
									<FormControlLabel control={<Switch checked={!!form.memberNeedsVisa} onChange={(e) => set('memberNeedsVisa', e.target.checked)} />} label={t('profile.needsVisa')} />
								</Stack>
							</Grid>
						</Grid>
					)}

					{isCompany && (
						<TextField select fullWidth label={t('profile.city')} value={form.memberLocation ?? ''} onChange={text('memberLocation')}>
							{LOCATIONS.map((l) => <MenuItem key={l} value={l}>{label(l)}</MenuItem>)}
						</TextField>
					)}
					<TextField label={isCompany ? t('profile.aboutCompany') : t('profile.aboutYou')} multiline minRows={4} value={form.memberDesc ?? ''} onChange={text('memberDesc')} inputProps={{ maxLength: 1000 }} />

					<Box>
						<Typography fontWeight={700} sx={{ mb: 1.5 }}>{t('profile.account')}</Typography>
						<Grid container spacing={2}>
							<Grid size={{ xs: 12, sm: 4 }}><TextField fullWidth label={t('auth.nick')} value={form.memberNick ?? ''} onChange={text('memberNick')} /></Grid>
							<Grid size={{ xs: 12, sm: 4 }}><TextField fullWidth label={t('profile.email')} type="email" value={form.memberEmail ?? ''} onChange={text('memberEmail')} /></Grid>
							<Grid size={{ xs: 12, sm: 4 }}><TextField fullWidth label={t('auth.phone')} value={form.memberPhone ?? ''} onChange={text('memberPhone')} /></Grid>
						</Grid>
					</Box>
					{error && <Alert severity="error">{error}</Alert>}
					<Stack direction="row" justifyContent="flex-end">
						<Button type="submit" variant="contained" size="large" disabled={busy}>{busy ? t('common.saving') : t('profile.save')}</Button>
					</Stack>
				</Stack>
			</Card>
		</Container>
	);
}
