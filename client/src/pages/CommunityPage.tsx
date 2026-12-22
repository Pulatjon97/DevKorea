import { Alert, Box, Button, Card, Container, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Skeleton, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import ChatBubbleOutlineRoundedIcon from '@mui/icons-material/ChatBubbleOutlineRounded';
import FavoriteBorderRoundedIcon from '@mui/icons-material/FavoriteBorderRounded';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import EditRoundedIcon from '@mui/icons-material/EditRounded';
import { FormEvent, useEffect, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { t } from '../i18n';
import { useAuth } from '../auth/AuthContext';
import { EmptyState, ErrorState, MemberAvatar, Pager } from '../components/Bits';
import { ARTICLE_CATEGORIES, displayName, label, timeAgo } from '../lib/labels';
import { useAsync } from '../lib/useAsync';
import { BoardArticle, Paged, totalOf } from '../lib/types';

const LIMIT = 10;

export default function CommunityPage() {
	const { member, openAuth } = useAuth();
	const navigate = useNavigate();
	const [category, setCategory] = useState('');
	const [text, setText] = useState('');
	const [q, setQ] = useState('');
	const [page, setPage] = useState(1);
	const [writeOpen, setWriteOpen] = useState(false);
	const [draft, setDraft] = useState({ articleCategory: 'CAREER', articleTitle: '', articleContent: '' });
	const [writeError, setWriteError] = useState<string | null>(null);

	useEffect(() => {
		const t = setTimeout(() => {
			setQ(text.trim());
			setPage(1);
		}, 350);
		return () => clearTimeout(t);
	}, [text]);

	const { data, loading, error, reload } = useAsync(() => {
		const search: Record<string, unknown> = {};
		if (category) search.articleCategory = category;
		if (q) search.text = q;
		return gql<{ getBoardArticles: Paged<BoardArticle> }>(Q.articles, { input: { page, limit: LIMIT, search } }).then((d) => d.getBoardArticles);
	}, [category, q, page]);

	const publish = async (e: FormEvent) => {
		e.preventDefault();
		setWriteError(null);
		try {
			const d = await gql<{ createBoardArticle: { _id: string } }>(Q.createArticle, { input: draft });
			setWriteOpen(false);
			setDraft({ articleCategory: 'CAREER', articleTitle: '', articleContent: '' });
			navigate(`/community/${d.createBoardArticle._id}`);
		} catch (err) {
			setWriteError((err as Error).message);
		}
	};

	return (
		<Container maxWidth="md" sx={{ py: 5 }}>
			<Stack direction="row" justifyContent="space-between" alignItems="flex-end" sx={{ mb: 2 }}>
				<Box>
					<Typography variant="h3">{t('community.title')}</Typography>
					<Typography color="text.secondary" sx={{ mt: 0.5 }}>{t('community.subtitle')}</Typography>
				</Box>
				<Button variant="contained" startIcon={<EditRoundedIcon />} onClick={() => (member ? setWriteOpen(true) : openAuth('login'))}>
					{t('community.write')}
				</Button>
			</Stack>
			<Tabs value={category} onChange={(_, v) => { setCategory(v); setPage(1); }} variant="scrollable" sx={{ mb: 2 }}>
				<Tab value="" label={t('common.all')} />
				{ARTICLE_CATEGORIES.map((c) => <Tab key={c} value={c} label={label(c)} />)}
			</Tabs>
			<TextField fullWidth placeholder={t('community.search')} value={text} onChange={(e) => setText(e.target.value)} sx={{ bgcolor: 'background.paper', mb: 2 }} />
			{error ? (
				<ErrorState message={error} onRetry={reload} />
			) : loading && !data ? (
				<Stack gap={1.5}>{[0, 1, 2].map((i) => <Skeleton key={i} variant="rounded" height={120} />)}</Stack>
			) : totalOf(data) === 0 ? (
				<EmptyState title={t('community.none')} text={t('community.noneText')} />
			) : (
				<Stack gap={1.5}>
					{data?.list.map((a) => (
						<Card key={a._id} component={RouterLink} to={`/community/${a._id}`} sx={{ p: 2.5, textDecoration: 'none', '&:hover': { borderColor: 'primary.main' } }}>
							<Stack direction="row" gap={1} alignItems="center">
								<MemberAvatar member={a.memberData} size={28} />
								<Typography variant="body2" fontWeight={700} color="text.primary">{displayName(a.memberData)}</Typography>
								<Typography variant="body2" color="text.secondary">· {timeAgo(a.createdAt)} ·</Typography>
								<Typography variant="body2" color="secondary" fontWeight={700}>{label(a.articleCategory)}</Typography>
							</Stack>
							<Typography variant="h6" color="text.primary" sx={{ mt: 1 }}>{a.articleTitle}</Typography>
							<Typography color="text.secondary" sx={{ mt: 0.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
								{a.articleContent}
							</Typography>
							<Stack direction="row" gap={2} sx={{ mt: 1.5, color: 'text.secondary', fontSize: 14 }}>
								<Stack direction="row" gap={0.5} alignItems="center"><FavoriteBorderRoundedIcon sx={{ fontSize: 17 }} /> {a.articleLikes}</Stack>
								<Stack direction="row" gap={0.5} alignItems="center"><ChatBubbleOutlineRoundedIcon sx={{ fontSize: 17 }} /> {a.articleComments}</Stack>
								<Stack direction="row" gap={0.5} alignItems="center"><VisibilityOutlinedIcon sx={{ fontSize: 17 }} /> {a.articleViews}</Stack>
							</Stack>
						</Card>
					))}
				</Stack>
			)}
			<Pager page={page} total={totalOf(data)} limit={LIMIT} onChange={setPage} />

			<Dialog open={writeOpen} onClose={() => setWriteOpen(false)} fullWidth maxWidth="sm">
				<Box component="form" onSubmit={publish}>
					<DialogTitle>{t('community.newPost')}</DialogTitle>
					<DialogContent>
						<Stack gap={2} sx={{ mt: 1 }}>
							<TextField select label={t('community.category')} value={draft.articleCategory} onChange={(e) => setDraft({ ...draft, articleCategory: e.target.value })}>
								{ARTICLE_CATEGORIES.map((c) => <MenuItem key={c} value={c}>{label(c)}</MenuItem>)}
							</TextField>
							<TextField label={t('community.postTitle')} value={draft.articleTitle} onChange={(e) => setDraft({ ...draft, articleTitle: e.target.value })} required inputProps={{ maxLength: 100 }} />
							<TextField label={t('community.body')} multiline minRows={7} value={draft.articleContent} onChange={(e) => setDraft({ ...draft, articleContent: e.target.value })} required inputProps={{ maxLength: 5000 }} />
							{writeError && <Alert severity="error">{writeError}</Alert>}
						</Stack>
					</DialogContent>
					<DialogActions sx={{ px: 3, pb: 3 }}>
						<Button onClick={() => setWriteOpen(false)}>{t('common.cancel')}</Button>
						<Button type="submit" variant="contained" disabled={draft.articleTitle.trim().length < 3 || draft.articleContent.trim().length < 3}>{t('community.publish')}</Button>
					</DialogActions>
				</Box>
			</Dialog>
		</Container>
	);
}
