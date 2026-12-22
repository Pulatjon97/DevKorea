import { Chip } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { ApplicationStatus } from '../lib/types';
import { label } from '../lib/labels';

const COLORS: Record<ApplicationStatus, string> = {
	SUBMITTED: '#3b6fe0',
	REVIEWING: '#d68a00',
	INTERVIEW: '#7b5cd6',
	OFFER: '#16a36a',
	HIRED: '#0f8f5c',
	REJECTED: '#e8484f',
	WITHDRAWN: '#8a93a8',
};

/** Same colour family in day and night mode: tinted background + coloured text */
export function StatusChip({ status }: { status: ApplicationStatus }) {
	const c = COLORS[status];
	return <Chip size="small" label={label(status)} sx={{ bgcolor: alpha(c, 0.14), color: c, fontWeight: 700 }} />;
}
