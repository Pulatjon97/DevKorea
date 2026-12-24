import { Box, Button, Checkbox, Chip, InputAdornment, List, ListItem, ListItemButton, ListItemText, Popover, Slider, Stack, TextField, Typography } from '@mui/material';
import ArrowDropDownRoundedIcon from '@mui/icons-material/ArrowDropDownRounded';
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import { useMemo, useRef, useState } from 'react';
import { t } from '../i18n';
import { label, SKILLS } from '../lib/labels';
import { SkillLevel } from '../lib/types';

const MAX_SKILLS = 50; // same limit as the API (MemberUpdate)
const START_LEVEL = 50; // where the slider starts for a newly chosen skill

interface Props {
	skills: string[];
	levels: SkillLevel[];
	onChange: (skills: string[], levels: SkillLevel[]) => void;
}

/** Choose many skills without closing the list, and set how well you know each one (1-100%) */
export function SkillLevelPicker({ skills, levels, onChange }: Props) {
	const field = useRef<HTMLDivElement>(null);
	const [open, setOpen] = useState(false);
	const [text, setText] = useState('');
	// chosen skills go to the top when the list opens; the order then stays, so rows never jump while choosing
	const [order, setOrder] = useState<string[]>(SKILLS);

	const levelOf = (skill: string) => levels.find((l) => l.skill === skill)?.level;
	const visible = useMemo(() => order.filter((s) => label(s).toLowerCase().includes(text.trim().toLowerCase())), [order, text]);
	const full = skills.length >= MAX_SKILLS;

	const openList = () => {
		setOrder([...skills, ...SKILLS.filter((s) => !skills.includes(s))]);
		setText('');
		setOpen(true);
	};
	const remove = (skill: string) => onChange(skills.filter((s) => s !== skill), levels.filter((l) => l.skill !== skill));
	const toggle = (skill: string) => {
		if (skills.includes(skill)) remove(skill);
		else if (!full) onChange([...skills, skill], [...levels.filter((l) => l.skill !== skill), { skill, level: START_LEVEL }]);
	};
	const setLevel = (skill: string, level: number) => onChange(skills, [...levels.filter((l) => l.skill !== skill), { skill, level }]);

	return (
		<>
			<Box
				ref={field}
				onClick={openList}
				sx={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 1, minHeight: 40, px: 1.5, py: 1, border: 1, borderColor: open ? 'primary.main' : 'action.disabled', borderRadius: 1, cursor: 'pointer', '&:hover': { borderColor: 'text.primary' } }}
			>
				<Typography variant="caption" color={open ? 'primary' : 'text.secondary'} sx={{ position: 'absolute', top: -10, left: 10, px: 0.5, bgcolor: 'background.paper' }}>
					{t('profile.skills')}
				</Typography>
				<Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ flex: 1, minWidth: 0 }}>
					{skills.map((s) => (
						<Chip key={s} size="small" label={levelOf(s) == null ? label(s) : `${label(s)} ${levelOf(s)}%`} onDelete={() => remove(s)} onClick={openList} />
					))}
				</Stack>
				<Button size="small" onClick={openList} endIcon={<ArrowDropDownRoundedIcon />} aria-haspopup="dialog" aria-expanded={open} sx={{ flexShrink: 0 }}>
					{t('skill.choose')}
				</Button>
			</Box>
			<Typography variant="caption" color="text.secondary" component="p" sx={{ mt: 0.5, mx: 1.5 }}>{t('skill.help')}</Typography>

			<Popover
				open={open}
				onClose={() => setOpen(false)}
				anchorEl={field.current}
				anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
				slotProps={{ paper: { sx: { width: field.current?.clientWidth, maxHeight: 460, display: 'flex', flexDirection: 'column', border: 1, borderColor: 'divider' } } }}
			>
				<Box sx={{ p: 1.5, borderBottom: 1, borderColor: 'divider' }}>
					<TextField
						fullWidth
						autoFocus
						placeholder={t('skill.search')}
						value={text}
						onChange={(e) => setText(e.target.value)}
						onKeyDown={(e) => {
							if (e.key !== 'Enter') return;
							e.preventDefault(); // Enter must not save the whole profile
							if (visible.length === 1) toggle(visible[0]);
						}}
						slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchRoundedIcon fontSize="small" /></InputAdornment> } }}
					/>
				</Box>
				<List dense sx={{ flex: 1, overflowY: 'auto', py: 0.5 }}>
					{visible.map((s) => {
						const chosen = skills.includes(s);
						const level = levelOf(s);
						return (
							<ListItem key={s} disablePadding sx={{ flexWrap: { xs: 'wrap', sm: 'nowrap' }, bgcolor: chosen ? 'tint.main' : undefined }}>
								<ListItemButton onClick={() => toggle(s)} disabled={!chosen && full} sx={{ py: 0.25, flex: chosen ? { xs: '1 0 100%', sm: '0 0 210px' } : 1 }}>
									<Checkbox edge="start" size="small" checked={chosen} tabIndex={-1} disableRipple inputProps={{ 'aria-label': label(s) }} />
									<ListItemText primary={label(s)} primaryTypographyProps={{ fontWeight: chosen ? 700 : 400 }} />
								</ListItemButton>
								{chosen && (
									<Stack direction="row" gap={2} alignItems="center" sx={{ flex: 1, pl: { xs: 6, sm: 1 }, pr: 2.5 }}>
										<Slider size="small" min={1} max={100} value={level ?? 100} onChange={(_, v) => setLevel(s, v as number)} aria-label={t('skill.levelOf', { skill: label(s) })} />
										<Typography variant="body2" fontWeight={700} sx={{ width: 64, textAlign: 'right', flexShrink: 0 }}>{level == null ? t('skill.notSet') : `${level}%`}</Typography>
									</Stack>
								)}
							</ListItem>
						);
					})}
					{visible.length === 0 && <Typography color="text.secondary" sx={{ p: 2 }}>{t('skill.none')}</Typography>}
				</List>
				<Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ p: 1.5, borderTop: 1, borderColor: 'divider' }}>
					<Typography variant="body2" color="text.secondary">{t('skill.count', { n: skills.length, max: MAX_SKILLS })}</Typography>
					<Button variant="contained" size="small" onClick={() => setOpen(false)}>{t('skill.done')}</Button>
				</Stack>
			</Popover>
		</>
	);
}
