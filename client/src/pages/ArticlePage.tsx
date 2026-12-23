import { Box, Button, Card, Container, Skeleton, Stack, Typography } from '@mui/material';
import FavoriteBorderRoundedIcon from '@mui/icons-material/FavoriteBorderRounded';
import FavoriteRoundedIcon from '@mui/icons-material/FavoriteRounded';
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { t, tp } from '../i18n';
import { useAuth } from '../auth/AuthContext';
import { ErrorState, MemberAvatar } from '../components/Bits';
import { AdminBox, ArticleActions } from '../components/AdminTools';
import { Comments } from '../components/Comments';
import { displayName, label, timeAgo } from '../lib/labels';
import { useAsync } from '../lib/useAsync';
import { useToast } from '../lib/toast';
import { BoardArticle } from '../lib/types';

export default function ArticlePage() {
	const { id = '' } = useParams();
	const navigate = useNavigate();
	const { member, openAuth } = useAuth();
	const toast = useToast();
	const { data: a, loading, error, reload, setData } = useAsync(() => gql<{ getBoardArticle: BoardArticle }>(Q.article, { id }).then((d) => d.getBoardArticle), [id, member?._id]);

	if (error) return <Container sx={{ py: 6 }}><ErrorState message={error} onRetry={reload} /></Container>;
	if (loading && !a) return <Container maxWidth="md" sx={{ py: 6 }}><Skeleton variant="rounded" height={320} /></Container>;
	if (!a) return null;

	const liked = !!a.meLiked?.length;
	const like = async () => {
		if (!member) return openAuth('login');
		try {
			const d = await gql<{ likeTargetBoardArticle: BoardArticle }>(Q.likeArticle, { id: a._id });
			setData({ ...a, articleLikes: d.likeTargetBoardArticle.articleLikes, meLiked: d.likeTargetBoardArticle.meLiked });
		} catch (err) {
			toast((err as Error).message, 'error');
		}
	};

	const remove = async () => {
		if (!window.confirm(t('community.confirmDelete'))) return;
		try {
			await gql(Q.updateArticle, { input: { _id: a._id, articleStatus: 'DELETE' } });
			toast(t('community.deleted'), 'info');
			navigate('/community');
		} catch (err) {
			toast((err as Error).message, 'error');
		}
	};

	return (
		<Container maxWidth="md" sx={{ py: 5 }}>
			<Button component={RouterLink} to="/community" startIcon={<ArrowBackRoundedIcon />} sx={{ mb: 2 }}>{t('community.back')}</Button>
			<Card sx={{ p: { xs: 3, md: 4 } }}>
				<Typography color="secondary" fontWeight={700}>{label(a.articleCategory)}</Typography>
				<Typography variant="h3" sx={{ mt: 1, fontSize: { xs: 28, md: 34 } }}>{a.articleTitle}</Typography>
				<Stack direction="row" gap={1.5} alignItems="center" sx={{ mt: 2 }}>
					<RouterLink to={`/members/${a.memberId}`}><MemberAvatar member={a.memberData} size={40} /></RouterLink>
					<Box>
						<Typography fontWeight={700}>{displayName(a.memberData)}</Typography>
						<Typography variant="body2" color="text.secondary">{timeAgo(a.createdAt)} · {t('common.views', { n: a.articleViews })}</Typography>
					</Box>
					<Box sx={{ flex: 1 }} />
					{member?._id === a.memberId && <Button color="error" onClick={remove}>{t('common.delete')}</Button>}
				</Stack>
				<Typography sx={{ mt: 3, whiteSpace: 'pre-wrap', lineHeight: 1.8, fontSize: 17 }}>{a.articleContent}</Typography>
				<Button sx={{ mt: 3 }} variant={liked ? 'contained' : 'outlined'} color="secondary" startIcon={liked ? <FavoriteRoundedIcon /> : <FavoriteBorderRoundedIcon />} onClick={like}>
					{tp('community.likes', a.articleLikes)}
				</Button>
				<AdminBox>
					<ArticleActions article={a} onGone={() => navigate('/community')} />
				</AdminBox>
			</Card>
			<Card sx={{ p: { xs: 3, md: 4 }, mt: 3 }}>
				<Comments group="ARTICLE" refId={a._id} onCountChange={(d) => setData({ ...a, articleComments: a.articleComments + d })} />
			</Card>
		</Container>
	);
}
