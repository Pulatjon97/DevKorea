import { Avatar, Box, Button, Chip, Pagination, Stack, Typography } from '@mui/material';
import SearchOffRoundedIcon from '@mui/icons-material/SearchOffRounded';
import { ReactNode } from 'react';
import { t } from '../i18n';
import { displayName, imageUrl, initials, label } from '../lib/labels';
import { Member, SkillLevel } from '../lib/types';
import { colors } from '../theme';

/** Company logo or member photo, with initials as a fallback */
export function MemberAvatar({ member, size = 44, square }: { member?: Member | null; size?: number; square?: boolean }) {
	const name = displayName(member) || '?';
	const palette = [colors.blue, colors.red, '#7b5cd6', '#0f9b8e', colors.amber, '#34508f'];
	const color = palette[name.charCodeAt(0) % palette.length];
	return (
		<Avatar
			src={imageUrl(member?.memberImage)}
			variant={square ? 'rounded' : 'circular'}
			sx={{ width: size, height: size, bgcolor: color, color: '#fff', fontWeight: 700, fontSize: size * 0.38, borderRadius: square ? 2.5 : '50%' }}
		>
			{initials(name)}
		</Avatar>
	);
}

/** "React 80%", or just "React" when no level was set */
export const skillLabel = (skill: string, levels?: SkillLevel[] | null) => {
	const level = levels?.find((l) => l.skill === skill)?.level;
	return level == null ? label(skill) : `${label(skill)} ${level}%`;
};

export function SkillChips({ skills, levels, max = 99, size = 'small' }: { skills?: string[] | null; levels?: SkillLevel[] | null; max?: number; size?: 'small' | 'medium' }) {
	if (!skills?.length) return null;
	return (
		<Stack direction="row" flexWrap="wrap" gap={0.75}>
			{skills.slice(0, max).map((s) => (
				<Chip key={s} label={skillLabel(s, levels)} size={size} sx={{ bgcolor: 'tint.main', color: 'tint.contrastText' }} />
			))}
			{skills.length > max && <Chip size={size} label={`+${skills.length - max}`} variant="outlined" />}
		</Stack>
	);
}

export function EmptyState({ title, text, action }: { title: string; text?: string; action?: ReactNode }) {
	return (
		<Box sx={{ textAlign: 'center', py: 8, px: 2, border: 1, borderStyle: 'dashed', borderColor: 'divider', borderRadius: 3, bgcolor: 'background.paper' }}>
			<SearchOffRoundedIcon sx={{ fontSize: 44, color: 'text.secondary', mb: 1 }} />
			<Typography variant="h6">{title}</Typography>
			{text && (
				<Typography color="text.secondary" sx={{ mt: 0.5, maxWidth: 420, mx: 'auto' }}>
					{text}
				</Typography>
			)}
			{action && <Box sx={{ mt: 2 }}>{action}</Box>}
		</Box>
	);
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
	return (
		<EmptyState
			title={t('common.somethingWrong')}
			text={message}
			action={onRetry && <Button variant="outlined" onClick={onRetry}>{t('common.tryAgain')}</Button>}
		/>
	);
}

export function Pager({ page, total, limit, onChange }: { page: number; total: number; limit: number; onChange: (p: number) => void }) {
	const count = Math.ceil(total / limit);
	if (count <= 1) return null;
	return (
		<Stack alignItems="center" sx={{ mt: 4 }}>
			<Pagination
				page={page}
				count={count}
				color="primary"
				shape="rounded"
				onChange={(_, p) => {
					onChange(p);
					window.scrollTo({ top: 0, behavior: 'smooth' });
				}}
			/>
		</Stack>
	);
}

export function SectionTitle({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
	return (
		<Stack direction="row" alignItems="flex-end" justifyContent="space-between" sx={{ mb: 2.5 }} gap={2}>
			<Box>
				<Typography variant="h5">{title}</Typography>
				{subtitle && <Typography color="text.secondary">{subtitle}</Typography>}
			</Box>
			{action}
		</Stack>
	);
}
