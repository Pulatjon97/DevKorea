import { Box, Button, Card, Container, Skeleton, Stack, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { t } from '../i18n';
import { useAuth } from '../auth/AuthContext';
import { EmptyState, ErrorState, MemberAvatar } from '../components/Bits';
import { timeAgo } from '../lib/labels';
import { useAsync } from '../lib/useAsync';
import { Notification, Paged } from '../lib/types';
import { colors } from '../theme';

export default function NotificationsPage() {
	const navigate = useNavigate();
	const { member } = useAuth();
	const { data, loading, error, reload } = useAsync(
		() => gql<{ getNotifications: Paged<Notification> & { unreadCount: number } }>(Q.notifications, { input: { page: 1, limit: 50, search: {} } }).then((d) => d.getNotifications),
		[],
	);

	const open = async (n: Notification) => {
		if (n.notificationStatus === 'WAIT') await gql(Q.markRead, { id: n._id }).catch(() => {});
		if (n.notificationType === 'APPLICATION') navigate(member?.memberType === 'COMPANY' ? `/dashboard?job=${n.jobId}` : '/me');
		else if (n.notificationType === 'APPLICATION_STATUS') navigate('/me');
		else if (n.jobId) navigate(`/jobs/${n.jobId}`);
		else if (n.articleId) navigate(`/community/${n.articleId}`);
		else if (n.authorData?._id) navigate(`/members/${n.authorData._id}`);
		else reload();
	};

	const readAll = async () => {
		await gql(Q.markAllRead).catch(() => {});
		reload();
	};

	return (
		<Container maxWidth="sm" sx={{ py: 5 }}>
			<Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 3 }}>
				<Typography variant="h4">{t('notif.title')}</Typography>
				{!!data?.unreadCount && <Button onClick={readAll}>{t('notif.readAll')}</Button>}
			</Stack>
			{error ? (
				<ErrorState message={error} onRetry={reload} />
			) : loading && !data ? (
				<Skeleton variant="rounded" height={200} />
			) : !data?.list.length ? (
				<EmptyState title={t('notif.empty')} text={t('notif.emptyText')} />
			) : (
				<Card>
					{data.list.map((n, i) => (
						<Stack
							key={n._id}
							direction="row"
							gap={1.5}
							onClick={() => open(n)}
							sx={{ p: 2, cursor: 'pointer', borderTop: i ? 1 : 0, borderColor: 'divider', bgcolor: n.notificationStatus === 'WAIT' ? 'tint.main' : 'background.paper', '&:hover': { bgcolor: 'tint.main' } }}
						>
							<MemberAvatar member={n.authorData} size={40} />
							<Box sx={{ flex: 1 }}>
								<Typography fontWeight={n.notificationStatus === 'WAIT' ? 700 : 500}>{n.notificationTitle}</Typography>
								{n.notificationDesc && <Typography variant="body2" color="text.secondary">“{n.notificationDesc}”</Typography>}
								<Typography variant="body2" color="text.secondary">{timeAgo(n.createdAt)}</Typography>
							</Box>
							{n.notificationStatus === 'WAIT' && <Box sx={{ width: 9, height: 9, borderRadius: '50%', bgcolor: colors.red, mt: 1 }} />}
						</Stack>
					))}
				</Card>
			)}
		</Container>
	);
}
