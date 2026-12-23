import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, ListSubheader, Menu, MenuItem, Stack, TextField, Typography } from '@mui/material';
import Grid from '@mui/material/Grid2';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import AcUnitRoundedIcon from '@mui/icons-material/AcUnitRounded';
import BlockRoundedIcon from '@mui/icons-material/BlockRounded';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import { FormEvent, ReactNode, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { useAuth } from '../auth/AuthContext';
import { t } from '../i18n';
import { displayName, formatDate, KOREAN_LEVELS, koreanLabel, label, LOCATIONS } from '../lib/labels';
import { useToast } from '../lib/toast';
import { BoardArticle, Job, Member } from '../lib/types';

/** Buttons only admins see. The API checks the ADMIN role again on every call. */

const STATUS_COLOR: Record<string, 'success' | 'error' | 'default' | 'warning' | 'info'> = { ACTIVE: 'success', FREEZE: 'info', BLOCK: 'error', HOLD: 'warning' };

export function AdminStatus({ status, until }: { status?: string; until?: string | null }) {
	if (!status) return null;
	return <Chip size="small" color={STATUS_COLOR[status] ?? 'default'} label={status === 'FREEZE' && until ? t('admin.frozenUntil', { date: formatDate(until) }) : t(`admin.st.${status}`)} />;
}

/** The framed box shown to admins on public pages */
export function AdminBox({ children, status, until }: { children: ReactNode; status?: string; until?: string | null }) {
	const { member } = useAuth();
	if (member?.memberType !== 'ADMIN') return null;
	return (
		<Stack
			direction={{ xs: 'column', sm: 'row' }}
			alignItems={{ sm: 'center' }}
			gap={1.5}
			sx={{ mt: 3, p: 2, borderRadius: 2, bgcolor: 'tint.main', color: 'tint.contrastText' }}
		>
			<Stack direction="row" gap={1} alignItems="center" sx={{ flex: 1 }}>
				<AdminPanelSettingsOutlinedIcon />
				<Typography fontWeight={700}>{t('admin.tools')}</Typography>
				<AdminStatus status={status} until={until} />
			</Stack>
			{children}
		</Stack>
	);
}

/** Runs one admin call: optional question first, then a toast that says what was done */
export function useAdminAction() {
	const toast = useToast();
	const [busy, setBusy] = useState(false);
	const run = async <T,>(query: string, variables: Record<string, unknown>, done: string, question?: string): Promise<T | null> => {
		if (question && !window.confirm(question)) return null;
		setBusy(true);
		try {
			const data = await gql<T>(query, variables);
			toast(done);
			return data;
		} catch (err) {
			toast((err as Error).message, 'error');
			return null;
		} finally {
			setBusy(false);
		}
	};
	return { busy, run };
}

const FREEZE_PERIODS = ['ONE_WEEK', 'ONE_MONTH', 'THREE_MONTHS'] as const;

export function MemberActions({ target, onChange }: { target: Member; onChange: (m: Member) => void }) {
	const { member: me } = useAuth();
	const { busy, run } = useAdminAction();
	const [editing, setEditing] = useState(false);
	const [freezeAnchor, setFreezeAnchor] = useState<HTMLElement | null>(null);
	const name = displayName(target);
	const isMe = me?._id === target._id;

	const update = async (change: Partial<Member> & { freezePeriod?: string }, done: string, question?: string) => {
		const d = await run<{ updateMemberByAdmin: Member }>(Q.updateMemberByAdmin, { input: { _id: target._id, ...change } }, done, question);
		if (d) onChange({ ...target, ...d.updateMemberByAdmin });
	};

	return (
		<Stack direction="row" gap={1} flexWrap="wrap">
			<Button size="small" variant="contained" startIcon={<EditOutlinedIcon />} disabled={busy} onClick={() => setEditing(true)}>{t('admin.edit')}</Button>
			{isMe ? (
				<Chip label={t('admin.you')} variant="outlined" />
			) : (
				<>
					{target.memberStatus === 'ACTIVE' ? (
						<>
							<Button size="small" variant="outlined" startIcon={<AcUnitRoundedIcon />} disabled={busy} aria-haspopup="menu" onClick={(e) => setFreezeAnchor(e.currentTarget)}>
								{t('admin.freeze')}
							</Button>
							<Menu anchorEl={freezeAnchor} open={!!freezeAnchor} onClose={() => setFreezeAnchor(null)}>
								<ListSubheader sx={{ lineHeight: 1.4, py: 1, maxWidth: 260, bgcolor: 'transparent' }}>{t('admin.freezeInfo')}</ListSubheader>
								{FREEZE_PERIODS.map((p) => (
									<MenuItem
										key={p}
										onClick={() => {
											setFreezeAnchor(null);
											update({ memberStatus: 'FREEZE', freezePeriod: p }, t('admin.done.freeze', { period: t(`admin.period.${p}`) }));
										}}
									>
										{t(`admin.period.${p}`)}
									</MenuItem>
								))}
							</Menu>
						</>
					) : (
						<Button size="small" variant="outlined" color="success" disabled={busy} onClick={() => update({ memberStatus: 'ACTIVE' }, t(target.memberStatus === 'FREEZE' ? 'admin.done.unfreeze' : target.memberStatus === 'BLOCK' ? 'admin.done.unblock' : 'admin.done.restore'))}>
							{target.memberStatus === 'FREEZE' ? t('admin.unfreeze') : target.memberStatus === 'BLOCK' ? t('admin.unblock') : t('admin.restore')}
						</Button>
					)}
					{(target.memberStatus === 'ACTIVE' || target.memberStatus === 'FREEZE') && (
						<Button size="small" variant="outlined" color="error" startIcon={<BlockRoundedIcon />} disabled={busy} onClick={() => update({ memberStatus: 'BLOCK' }, t('admin.done.block'), t('admin.askBlock', { name }))}>
							{t('admin.block')}
						</Button>
					)}
					{target.memberStatus !== 'DELETE' && (
						<Button size="small" color="error" disabled={busy} onClick={() => update({ memberStatus: 'DELETE' }, t('admin.done.delete'), t('admin.askDelete', { name }))}>{t('common.delete')}</Button>
					)}
				</>
			)}
			{editing && <EditMemberDialog target={target} onClose={() => setEditing(false)} onSaved={(m) => onChange({ ...target, ...m })} />}
		</Stack>
	);
}

const TEXT_FIELDS = ['memberNick', 'memberFullName', 'memberTitle', 'companyName', 'companyIndustry', 'memberDesc'] as const;

function EditMemberDialog({ target, onClose, onSaved }: { target: Member; onClose: () => void; onSaved: (m: Member) => void }) {
	const toast = useToast();
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const isCompany = !!target.companyName || target.memberType === 'COMPANY';
	const initial = {
		memberNick: target.memberNick,
		memberFullName: target.memberFullName ?? '',
		memberTitle: target.memberTitle ?? '',
		companyName: target.companyName ?? '',
		companyIndustry: target.companyIndustry ?? '',
		memberDesc: target.memberDesc ?? '',
		memberLocation: target.memberLocation ?? '',
		memberExperience: String(target.memberExperience ?? 0),
		memberKoreanLevel: target.memberKoreanLevel ?? 'NONE',
	};
	const [form, setForm] = useState<typeof initial>(initial);

	const save = async (e: FormEvent) => {
		e.preventDefault();
		// send only what changed
		const input: Record<string, unknown> = { _id: target._id };
		for (const k of TEXT_FIELDS) if (form[k].trim() !== initial[k]) input[k] = form[k].trim();
		if (form.memberLocation !== initial.memberLocation) input.memberLocation = form.memberLocation;
		if (form.memberKoreanLevel !== initial.memberKoreanLevel) input.memberKoreanLevel = form.memberKoreanLevel;
		if (form.memberExperience !== initial.memberExperience) input.memberExperience = Number(form.memberExperience);
		if (Object.keys(input).length === 1) return onClose();

		setBusy(true);
		setError(null);
		try {
			const d = await gql<{ updateMemberByAdmin: Member }>(Q.updateMemberByAdmin, { input });
			toast(t('admin.done.edit'));
			onSaved(d.updateMemberByAdmin);
			onClose();
		} catch (err) {
			setError((err as Error).message);
			setBusy(false);
		}
	};

	const field = (key: keyof typeof initial, title: string, extra: object = {}) => (
		<TextField fullWidth label={title} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} {...extra} />
	);

	return (
		<Dialog open onClose={onClose} fullWidth maxWidth="sm">
			<Box component="form" onSubmit={save}>
				<DialogTitle>{t('admin.editTitle', { name: displayName(target) })}</DialogTitle>
				<DialogContent>
					<Grid container spacing={2} sx={{ pt: 1 }}>
						<Grid size={{ xs: 12, sm: 6 }}>{field('memberNick', t('auth.nick'), { required: true })}</Grid>
						{isCompany ? (
							<>
								<Grid size={{ xs: 12, sm: 6 }}>{field('companyName', t('auth.companyName'))}</Grid>
								<Grid size={{ xs: 12, sm: 6 }}>{field('companyIndustry', t('profile.industry'))}</Grid>
							</>
						) : (
							<>
								<Grid size={{ xs: 12, sm: 6 }}>{field('memberFullName', t('profile.fullName'))}</Grid>
								<Grid size={{ xs: 12, sm: 6 }}>{field('memberTitle', t('profile.title'))}</Grid>
							</>
						)}
						<Grid size={{ xs: 12, sm: 6 }}>
							{field('memberLocation', t('profile.city'), { select: true, children: LOCATIONS.map((l) => <MenuItem key={l} value={l}>{label(l)}</MenuItem>) })}
						</Grid>
						{!isCompany && (
							<>
								<Grid size={{ xs: 12, sm: 6 }}>{field('memberExperience', t('profile.experience'), { type: 'number', inputProps: { min: 0, max: 50 } })}</Grid>
								<Grid size={{ xs: 12, sm: 6 }}>
									{field('memberKoreanLevel', t('profile.korean'), { select: true, children: KOREAN_LEVELS.map((k) => <MenuItem key={k} value={k}>{koreanLabel(k)}</MenuItem>) })}
								</Grid>
							</>
						)}
						<Grid size={12}>{field('memberDesc', t('member.about'), { multiline: true, minRows: 4, inputProps: { maxLength: 1000 } })}</Grid>
					</Grid>
					{error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
				</DialogContent>
				<DialogActions sx={{ px: 3, pb: 3 }}>
					<Button onClick={onClose}>{t('common.cancel')}</Button>
					<Button type="submit" variant="contained" disabled={busy}>{busy ? t('common.saving') : t('common.save')}</Button>
				</DialogActions>
			</Box>
		</Dialog>
	);
}

/** `onGone` runs after a delete, because the job page no longer exists then */
export function JobActions({ job, onChange, onGone }: { job: Job; onChange: (j: Job) => void; onGone: () => void }) {
	const navigate = useNavigate();
	const { busy, run } = useAdminAction();

	const setStatus = async (jobStatus: Job['jobStatus'], question?: string) => {
		const d = await run(Q.updateJobByAdmin, { input: { _id: job._id, jobStatus } }, t(jobStatus === 'CLOSED' ? 'dash.closed' : jobStatus === 'ACTIVE' ? 'dash.reopened' : 'dash.deleted'), question);
		if (!d) return;
		if (jobStatus === 'DELETE') onGone();
		else onChange({ ...job, jobStatus });
	};
	const removeForever = async () => {
		if (await run(Q.removeJobByAdmin, { id: job._id }, t('admin.done.jobForever'), t('admin.askForever', { name: job.jobTitle }))) onGone();
	};

	if (job.jobStatus === 'DELETE') return <Button size="small" color="error" disabled={busy} onClick={removeForever}>{t('admin.forever')}</Button>;
	return (
		<Stack direction="row" gap={1} flexWrap="wrap">
			<Button size="small" variant="contained" startIcon={<EditOutlinedIcon />} onClick={() => navigate(`/post-job/${job._id}`)}>{t('common.edit')}</Button>
			{job.jobStatus === 'ACTIVE' ? (
				<Button size="small" variant="outlined" disabled={busy} onClick={() => setStatus('CLOSED')}>{t('dash.close')}</Button>
			) : (
				<Button size="small" variant="outlined" disabled={busy} onClick={() => setStatus('ACTIVE')}>{t('dash.reopen')}</Button>
			)}
			<Button size="small" color="error" disabled={busy} onClick={() => setStatus('DELETE', t('admin.askDelete', { name: job.jobTitle }))}>{t('common.delete')}</Button>
		</Stack>
	);
}

export function ArticleActions({ article, onGone }: { article: BoardArticle; onGone: () => void }) {
	const { busy, run } = useAdminAction();
	const deleted = article.articleStatus === 'DELETE';
	const remove = async () => {
		const name = article.articleTitle;
		const d = deleted
			? await run(Q.removeArticleByAdmin, { id: article._id }, t('admin.done.postForever'), t('admin.askForever', { name }))
			: await run(Q.updateArticleByAdmin, { input: { _id: article._id, articleStatus: 'DELETE' } }, t('community.deleted'), t('admin.askDelete', { name }));
		if (d) onGone();
	};
	return (
		<Button size="small" color="error" variant={deleted ? 'text' : 'outlined'} disabled={busy} onClick={remove}>
			{deleted ? t('admin.forever') : t('common.delete')}
		</Button>
	);
}
