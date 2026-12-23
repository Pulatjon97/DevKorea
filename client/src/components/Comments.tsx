import { Box, Button, IconButton, Stack, TextField, Tooltip, Typography } from '@mui/material';
import DeleteOutlineRoundedIcon from '@mui/icons-material/DeleteOutlineRounded';
import { FormEvent, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { useAuth } from '../auth/AuthContext';
import { t } from '../i18n';
import { displayName, timeAgo } from '../lib/labels';
import { useAsync } from '../lib/useAsync';
import { useToast } from '../lib/toast';
import { Comment, Paged, totalOf } from '../lib/types';
import { MemberAvatar } from './Bits';

/** Comments under a job, an article or a member page */
export function Comments({ group, refId, onCountChange }: { group: 'JOB' | 'ARTICLE' | 'MEMBER'; refId: string; onCountChange?: (delta: number) => void }) {
	const { member, openAuth } = useAuth();
	const toast = useToast();
	const [text, setText] = useState('');
	const [busy, setBusy] = useState(false);
	const [limit, setLimit] = useState(10);

	const { data, reload } = useAsync(
		() =>
			gql<{ getComments: Paged<Comment> }>(Q.comments, {
				input: { page: 1, limit, search: { commentRefId: refId } },
			}).then((d) => d.getComments),
		[refId, limit],
	);

	const submit = async (e: FormEvent) => {
		e.preventDefault();
		if (!member) return openAuth('login');
		if (!text.trim()) return;
		setBusy(true);
		try {
			await gql(Q.createComment, { input: { commentGroup: group, commentRefId: refId, commentContent: text.trim() } });
			setText('');
			onCountChange?.(1);
			await reload();
		} catch (err) {
			toast((err as Error).message, 'error');
		} finally {
			setBusy(false);
		}
	};

	const isAdmin = member?.memberType === 'ADMIN';

	const remove = async (id: string, mine: boolean) => {
		if (!mine && !window.confirm(t('admin.askComment'))) return;
		try {
			if (mine) await gql(Q.deleteComment, { input: { _id: id, commentStatus: 'DELETE' } });
			else {
				await gql(Q.removeCommentByAdmin, { id });
				toast(t('admin.done.comment'));
			}
			onCountChange?.(-1);
			await reload();
		} catch (err) {
			toast((err as Error).message, 'error');
		}
	};

	const total = totalOf(data);

	return (
		<Box>
			<Typography variant="h6" sx={{ mb: 2 }}>
				{t('comments.title')} {total > 0 && <Box component="span" sx={{ color: 'text.secondary', fontWeight: 500 }}>({total})</Box>}
			</Typography>
			<Box component="form" onSubmit={submit} sx={{ mb: 3 }}>
				<TextField
					fullWidth
					multiline
					minRows={2}
					placeholder={member ? t('comments.placeholder') : t('comments.loginPlaceholder')}
					value={text}
					onChange={(e) => setText(e.target.value)}
					onFocus={() => !member && openAuth('login')}
					inputProps={{ maxLength: 1000 }}
				/>
				<Stack direction="row" justifyContent="flex-end" sx={{ mt: 1 }}>
					<Button type="submit" variant="contained" disabled={busy || !text.trim()}>
						{t('comments.submit')}
					</Button>
				</Stack>
			</Box>
			<Stack gap={2.5}>
				{data?.list.map((c) => (
					<Stack key={c._id} direction="row" gap={1.5}>
						<RouterLink to={`/members/${c.memberId}`}>
							<MemberAvatar member={c.memberData} size={36} />
						</RouterLink>
						<Box sx={{ flex: 1 }}>
							<Stack direction="row" alignItems="center" gap={1}>
								<Typography fontWeight={700} variant="body2">{displayName(c.memberData)}</Typography>
								<Typography variant="body2" color="text.secondary">{timeAgo(c.createdAt)}</Typography>
								<Box sx={{ flex: 1 }} />
								{(member?._id === c.memberId || isAdmin) && (
									<Tooltip title={t('common.delete')}>
										<IconButton size="small" aria-label={t('common.delete')} onClick={() => remove(c._id, member?._id === c.memberId)}>
											<DeleteOutlineRoundedIcon fontSize="small" />
										</IconButton>
									</Tooltip>
								)}
							</Stack>
							<Typography sx={{ whiteSpace: 'pre-wrap', mt: 0.25 }}>{c.commentContent}</Typography>
						</Box>
					</Stack>
				))}
				{total === 0 && <Typography color="text.secondary">{t('comments.none')}</Typography>}
				{total > (data?.list.length ?? 0) && (
					<Button onClick={() => setLimit(limit + 10)} sx={{ alignSelf: 'flex-start' }}>
						{t('comments.more')}
					</Button>
				)}
			</Stack>
		</Box>
	);
}
