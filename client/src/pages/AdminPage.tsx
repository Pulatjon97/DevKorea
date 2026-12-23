import { Box, Button, Card, Chip, Container, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Skeleton, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import AddCircleOutlineRoundedIcon from '@mui/icons-material/AddCircleOutlineRounded';
import SyncRoundedIcon from '@mui/icons-material/SyncRounded';
import { FormEvent, ReactNode, useEffect, useState } from 'react';
import { Link as RouterLink, useSearchParams } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { AdminStatus, ArticleActions, JobActions, MemberActions, useAdminAction } from '../components/AdminTools';
import { EmptyState, ErrorState, MemberAvatar, Pager } from '../components/Bits';
import { t, tp } from '../i18n';
import { displayName, formatDate, label, timeAgo } from '../lib/labels';
import { useToast } from '../lib/toast';
import { BoardArticle, Job, Member, Notice, Paged, totalOf } from '../lib/types';
import { useAsync } from '../lib/useAsync';

const LIMIT = 20;
const TABS = ['members', 'jobs', 'posts', 'notices'] as const;
type TabName = (typeof TABS)[number];

/** Loading, error, empty and paging: the same for all four lists */
function Results<T>({ query, page, setPage, children }: { query: { data: Paged<T> | null; loading: boolean; error: string | null; reload: () => void }; page: number; setPage: (p: number) => void; children: (item: T) => ReactNode }) {
	const { data, error, reload } = query;
	// after deleting the last row of a page, go back one page
	const empty = !!data && !data.list.length;
	useEffect(() => {
		if (empty && page > 1) setPage(page - 1);
	}, [empty, page, setPage]);

	if (error) return <ErrorState message={error} onRetry={reload} />;
	if (!data) return <Skeleton variant="rounded" height={260} />;
	if (empty) return <EmptyState title={t('admin.empty')} />;
	return (
		<>
			<Stack gap={1.5}>{data.list.map(children)}</Stack>
			<Pager page={page} total={totalOf(data)} limit={LIMIT} onChange={setPage} />
		</>
	);
}

function Row({ icon, title, to, status, until, tag, meta, actions }: { icon?: ReactNode; title: string; to?: string; status?: string; until?: string | null; tag?: string; meta: string; actions: ReactNode }) {
	return (
		<Card sx={{ p: 2 }}>
			<Stack direction={{ xs: 'column', md: 'row' }} gap={2} alignItems={{ md: 'center' }}>
				<Stack direction="row" gap={1.5} alignItems="center" sx={{ flex: 1, minWidth: 0 }}>
					{icon}
					<Box sx={{ minWidth: 0 }}>
						<Stack direction="row" gap={1} alignItems="center" flexWrap="wrap">
							<Typography {...(to ? { component: RouterLink, to } : {})} fontWeight={700} sx={{ color: 'text.primary', textDecoration: 'none', overflowWrap: 'anywhere' }}>
								{title}
							</Typography>
							{tag && <Chip size="small" variant="outlined" label={tag} />}
							<AdminStatus status={status} until={until} />
						</Stack>
						<Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{meta}</Typography>
					</Box>
				</Stack>
				{actions}
			</Stack>
		</Card>
	);
}

function Filter({ title, value, options, fmt, onChange }: { title: string; value: string; options: string[]; fmt: (v: string) => string; onChange: (v: string) => void }) {
	return (
		<TextField select label={title} value={value} onChange={(e) => onChange(e.target.value)} sx={{ minWidth: 150, bgcolor: 'background.paper' }} slotProps={{ inputLabel: { shrink: true }, select: { displayEmpty: true } }}>
			<MenuItem value="">{t('common.all')}</MenuItem>
			{options.map((o) => <MenuItem key={o} value={o}>{fmt(o)}</MenuItem>)}
		</TextField>
	);
}
const statusText = (s: string) => t(`admin.st.${s}`);
const input = (page: number, search: Record<string, unknown>) => ({ input: { page, limit: LIMIT, search } });

function MembersTab() {
	const [text, setText] = useState('');
	const [search, setSearch] = useState('');
	const [type, setType] = useState('');
	const [status, setStatus] = useState('');
	const [page, setPage] = useState(1);

	// wait until typing stops before asking the API
	useEffect(() => {
		const timer = setTimeout(() => {
			setSearch(text.trim());
			setPage(1);
		}, 300);
		return () => clearTimeout(timer);
	}, [text]);

	const query = useAsync(
		() =>
			gql<{ getAllMembersByAdmin: Paged<Member> }>(
				Q.allMembers,
				input(page, { ...(search && { text: search }), ...(type && { memberType: type }), ...(status && { memberStatus: status }) }),
			).then((d) => d.getAllMembersByAdmin),
		[search, type, status, page],
	);

	return (
		<>
			<Stack direction={{ xs: 'column', sm: 'row' }} gap={1.5} sx={{ mb: 2 }}>
				<TextField label={t('admin.search')} value={text} onChange={(e) => setText(e.target.value)} sx={{ flex: 1, bgcolor: 'background.paper' }} inputProps={{ maxLength: 50 }} />
				<Filter title={t('admin.type')} value={type} options={['DEVELOPER', 'COMPANY', 'ADMIN']} fmt={(v) => t(`role.${v}`)} onChange={(v) => { setType(v); setPage(1); }} />
				<Filter title={t('admin.status')} value={status} options={['ACTIVE', 'FREEZE', 'BLOCK', 'DELETE']} fmt={statusText} onChange={(v) => { setStatus(v); setPage(1); }} />
			</Stack>
			<Results query={query} page={page} setPage={setPage}>
				{(m) => (
					<Row
						key={m._id}
						icon={<MemberAvatar member={m} square={m.memberType === 'COMPANY'} />}
						title={displayName(m)}
						to={m.memberStatus === 'ACTIVE' ? `/members/${m._id}` : undefined}
						status={m.memberStatus}
						until={m.memberFrozenUntil}
						tag={t(`role.${m.memberType}`)}
						meta={`@${m.memberNick}, ${formatDate(m.createdAt)}`}
						actions={<MemberActions target={m} onChange={query.reload} />}
					/>
				)}
			</Results>
		</>
	);
}

function JobsTab() {
	const [status, setStatus] = useState('');
	const [page, setPage] = useState(1);
	const query = useAsync(() => gql<{ getAllJobsByAdmin: Paged<Job> }>(Q.allJobs, input(page, status ? { jobStatus: status } : {})).then((d) => d.getAllJobsByAdmin), [status, page]);
	return (
		<>
			<Box sx={{ mb: 2 }}>
				<Filter title={t('admin.status')} value={status} options={['ACTIVE', 'CLOSED', 'DELETE']} fmt={statusText} onChange={(v) => { setStatus(v); setPage(1); }} />
			</Box>
			<Results query={query} page={page} setPage={setPage}>
				{(j) => (
					<Row
						key={j._id}
						icon={<MemberAvatar member={j.memberData} square />}
						title={j.jobTitle}
						to={j.jobStatus === 'DELETE' ? undefined : `/jobs/${j._id}`}
						status={j.jobStatus}
						meta={`${displayName(j.memberData)}, ${tp('job.applicants', j.jobApplications)}, ${timeAgo(j.createdAt)}`}
						actions={<JobActions job={j} onChange={query.reload} onGone={query.reload} />}
					/>
				)}
			</Results>
		</>
	);
}

function PostsTab() {
	const [status, setStatus] = useState('');
	const [page, setPage] = useState(1);
	const query = useAsync(() => gql<{ getAllBoardArticlesByAdmin: Paged<BoardArticle> }>(Q.allArticles, input(page, status ? { articleStatus: status } : {})).then((d) => d.getAllBoardArticlesByAdmin), [status, page]);
	return (
		<>
			<Box sx={{ mb: 2 }}>
				<Filter title={t('admin.status')} value={status} options={['ACTIVE', 'DELETE']} fmt={statusText} onChange={(v) => { setStatus(v); setPage(1); }} />
			</Box>
			<Results query={query} page={page} setPage={setPage}>
				{(a) => (
					<Row
						key={a._id}
						icon={<MemberAvatar member={a.memberData} />}
						title={a.articleTitle}
						to={a.articleStatus === 'DELETE' ? undefined : `/community/${a._id}`}
						status={a.articleStatus}
						tag={label(a.articleCategory)}
						meta={`${displayName(a.memberData)}, ${timeAgo(a.createdAt)}`}
						actions={<ArticleActions article={a} onGone={query.reload} />}
					/>
				)}
			</Results>
		</>
	);
}

function NoticesTab() {
	const [page, setPage] = useState(1);
	const [editing, setEditing] = useState<Partial<Notice> | null>(null);
	const { busy, run } = useAdminAction();
	const query = useAsync(() => gql<{ getAllNoticesByAdmin: Paged<Notice> }>(Q.allNotices, input(page, {})).then((d) => d.getAllNoticesByAdmin), [page]);

	const save = async (e: FormEvent) => {
		e.preventDefault();
		if (!editing) return;
		const { _id, noticeCategory, noticeTitle = '', noticeContent = '' } = editing;
		const fields = { noticeCategory, noticeTitle: noticeTitle.trim(), noticeContent: noticeContent.trim() };
		const d = await run(_id ? Q.updateNotice : Q.createNotice, { input: _id ? { _id, ...fields } : { ...fields, noticeStatus: 'ACTIVE' } }, t(_id ? 'admin.done.noticeEdit' : 'admin.done.noticePublish'));
		if (d) {
			setEditing(null);
			query.reload();
		}
	};
	const act = async (q: string, vars: Record<string, unknown>, done: string, question?: string) => {
		if (await run(q, vars, done, question)) query.reload();
	};

	return (
		<>
			<Stack direction={{ xs: 'column', sm: 'row' }} gap={2} justifyContent="space-between" alignItems={{ sm: 'center' }} sx={{ mb: 2 }}>
				<Typography color="text.secondary">{t('admin.noticeInfo')}</Typography>
				<Button variant="contained" startIcon={<AddCircleOutlineRoundedIcon />} onClick={() => setEditing({ noticeCategory: 'ANNOUNCEMENT' })}>{t('admin.newNotice')}</Button>
			</Stack>
			<Results query={query} page={page} setPage={setPage}>
				{(n) => (
					<Row
						key={n._id}
						title={n.noticeTitle}
						status={n.noticeStatus}
						tag={label(n.noticeCategory)}
						meta={n.noticeContent.length > 140 ? `${n.noticeContent.slice(0, 140)}…` : n.noticeContent}
						actions={
							<Stack direction="row" gap={1} flexWrap="wrap">
								<Button size="small" variant="contained" onClick={() => setEditing(n)}>{t('common.edit')}</Button>
								<Button size="small" variant="outlined" disabled={busy} onClick={() => act(Q.updateNotice, { input: { _id: n._id, noticeStatus: n.noticeStatus === 'ACTIVE' ? 'HOLD' : 'ACTIVE' } }, t(n.noticeStatus === 'ACTIVE' ? 'admin.done.noticeHide' : 'admin.done.noticePublish'))}>
									{n.noticeStatus === 'ACTIVE' ? t('common.hide') : t('admin.publish')}
								</Button>
								<Button size="small" color="error" disabled={busy} onClick={() => act(Q.removeNotice, { id: n._id }, t('admin.done.noticeDelete'), t('admin.askForever', { name: n.noticeTitle }))}>{t('common.delete')}</Button>
							</Stack>
						}
					/>
				)}
			</Results>

			<Dialog open={!!editing} onClose={() => setEditing(null)} fullWidth maxWidth="sm">
				<Box component="form" onSubmit={save}>
					<DialogTitle>{editing?._id ? t('admin.editNotice') : t('admin.newNotice')}</DialogTitle>
					<DialogContent>
						<Stack gap={2} sx={{ pt: 1 }}>
							<TextField select label={t('community.category')} value={editing?.noticeCategory ?? 'FAQ'} onChange={(e) => setEditing({ ...editing, noticeCategory: e.target.value })}>
								{['FAQ', 'ANNOUNCEMENT', 'TERMS'].map((c) => <MenuItem key={c} value={c}>{label(c)}</MenuItem>)}
							</TextField>
							<TextField label={t('community.postTitle')} value={editing?.noticeTitle ?? ''} onChange={(e) => setEditing({ ...editing, noticeTitle: e.target.value })} required inputProps={{ minLength: 3, maxLength: 150 }} />
							<TextField label={t('admin.noticeText')} value={editing?.noticeContent ?? ''} onChange={(e) => setEditing({ ...editing, noticeContent: e.target.value })} required multiline minRows={5} inputProps={{ minLength: 3, maxLength: 10000 }} />
						</Stack>
					</DialogContent>
					<DialogActions sx={{ px: 3, pb: 3 }}>
						<Button onClick={() => setEditing(null)}>{t('common.cancel')}</Button>
						<Button type="submit" variant="contained" disabled={busy}>{editing?._id ? t('common.save') : t('admin.publish')}</Button>
					</DialogActions>
				</Box>
			</Dialog>
		</>
	);
}

export default function AdminPage() {
	const toast = useToast();
	const [params, setParams] = useSearchParams();
	const [running, setRunning] = useState(false);
	const tab: TabName = TABS.find((x) => x === params.get('tab')) ?? 'members';

	const runTasks = async () => {
		setRunning(true);
		try {
			const d = await gql<{ runBatchByAdmin: { closedJobs: number } }>(Q.runBatch);
			toast(t('admin.tasksDone', { n: d.runBatchByAdmin.closedJobs }));
		} catch (err) {
			toast((err as Error).message, 'error');
		} finally {
			setRunning(false);
		}
	};

	return (
		<Container maxWidth="lg" sx={{ py: 5 }}>
			<Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" alignItems={{ sm: 'center' }} gap={2}>
				<Box>
					<Typography variant="h4">{t('admin.title')}</Typography>
					<Typography color="text.secondary">{t('admin.subtitle')}</Typography>
				</Box>
				<Button variant="outlined" startIcon={<SyncRoundedIcon />} onClick={runTasks} disabled={running}>{t('admin.runTasks')}</Button>
			</Stack>
			<Tabs value={tab} onChange={(_, v) => setParams({ tab: v })} variant="scrollable" allowScrollButtonsMobile sx={{ mt: 3, mb: 3 }}>
				{TABS.map((x) => <Tab key={x} value={x} label={t(`admin.tab.${x}`)} />)}
			</Tabs>
			{tab === 'members' && <MembersTab />}
			{tab === 'jobs' && <JobsTab />}
			{tab === 'posts' && <PostsTab />}
			{tab === 'notices' && <NoticesTab />}
		</Container>
	);
}
