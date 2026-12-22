import { Box, Card, CardActionArea, Chip, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import BookmarkBorderRoundedIcon from '@mui/icons-material/BookmarkBorderRounded';
import BookmarkRoundedIcon from '@mui/icons-material/BookmarkRounded';
import FlightTakeoffRoundedIcon from '@mui/icons-material/FlightTakeoffRounded';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import TranslateRoundedIcon from '@mui/icons-material/TranslateRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import { MouseEvent, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { useAuth } from '../auth/AuthContext';
import { t, tp } from '../i18n';
import { daysLeft, displayName, koreanLabel, label, salary, timeAgo } from '../lib/labels';
import { useToast } from '../lib/toast';
import { Job } from '../lib/types';
import { MemberAvatar, SkillChips } from './Bits';

export function JobCard({ job, onChange }: { job: Job; onChange?: (job: Job) => void }) {
	const { member, openAuth } = useAuth();
	const toast = useToast();
	const [saved, setSaved] = useState(!!job.meLiked?.length);
	const left = daysLeft(job.jobDeadline);

	const toggleSave = async (e: MouseEvent) => {
		e.preventDefault();
		e.stopPropagation();
		if (!member) return openAuth('login');
		try {
			const data = await gql<{ likeTargetJob: Job }>(Q.likeJob, { id: job._id });
			const now = !!data.likeTargetJob.meLiked?.length;
			setSaved(now);
			onChange?.({ ...job, jobLikes: data.likeTargetJob.jobLikes, meLiked: data.likeTargetJob.meLiked });
			toast(now ? t('job.savedToast') : t('job.unsavedToast'), 'info');
		} catch (err) {
			toast((err as Error).message, 'error');
		}
	};

	return (
		<Card sx={{ transition: 'all .15s', '&:hover': { borderColor: 'primary.main', boxShadow: '0 6px 24px rgba(15,27,61,.10)' } }}>
			<CardActionArea component={RouterLink} to={`/jobs/${job._id}`} sx={{ p: 2.5 }}>
				<Stack direction="row" gap={2} alignItems="flex-start">
					<MemberAvatar member={job.memberData} square size={52} />
					<Box sx={{ flex: 1, minWidth: 0 }}>
						<Stack direction="row" alignItems="center" gap={1} flexWrap="wrap">
							<Typography variant="body2" color="text.secondary" fontWeight={600}>
								{displayName(job.memberData)}
							</Typography>
							<Typography variant="body2" color="text.secondary">· {timeAgo(job.createdAt)}</Typography>
							{job.meApplied && <Chip size="small" icon={<CheckCircleRoundedIcon />} label={t('job.applied')} color="success" variant="outlined" />}
							{job.jobStatus === 'CLOSED' && <Chip size="small" label={t('job.closed')} />}
						</Stack>
						<Typography variant="h6" sx={{ mt: 0.25, lineHeight: 1.3 }}>
							{job.jobTitle}
						</Typography>
						<Stack direction="row" gap={2} flexWrap="wrap" sx={{ mt: 1, color: 'text.secondary', fontSize: 14 }}>
							<Stack direction="row" alignItems="center" gap={0.5}>
								<PlaceOutlinedIcon sx={{ fontSize: 18 }} /> {label(job.jobLocation)} · {label(job.jobWorkMode)}
							</Stack>
							<Box fontWeight={700} color="text.primary">
								{salary(job.jobSalaryMin, job.jobSalaryMax)}
							</Box>
							<span>
								{label(job.jobLevel)} · {label(job.jobType)}
							</span>
						</Stack>
						<Stack direction="row" gap={1} flexWrap="wrap" sx={{ mt: 1.5 }}>
							{job.jobVisaSponsor && (
								<Chip size="small" icon={<FlightTakeoffRoundedIcon />} label={t('job.visa')} sx={{ bgcolor: 'good.main', color: 'good.contrastText', '& .MuiChip-icon': { color: 'inherit' } }} />
							)}
							<Chip
								size="small"
								icon={<TranslateRoundedIcon />}
								label={koreanLabel(job.jobKoreanLevel)}
								sx={job.jobKoreanLevel === 'NONE' ? { bgcolor: 'bad.main', color: 'bad.contrastText', '& .MuiChip-icon': { color: 'inherit' } } : undefined}
							/>
							{left !== null && left >= 0 && left <= 7 && <Chip size="small" color="warning" label={tp('job.daysLeft', left)} />}
						</Stack>
						<Box sx={{ mt: 1.5 }}>
							<SkillChips skills={job.jobSkills} max={6} />
						</Box>
					</Box>
					<Tooltip title={saved ? t('job.saved') : t('job.save')}>
						<IconButton onClick={toggleSave} onMouseDown={(e) => e.stopPropagation()} sx={{ color: saved ? 'secondary.main' : 'text.secondary' }}>
							{saved ? <BookmarkRoundedIcon /> : <BookmarkBorderRoundedIcon />}
						</IconButton>
					</Tooltip>
				</Stack>
			</CardActionArea>
		</Card>
	);
}
