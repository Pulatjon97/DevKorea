import { Accordion, AccordionDetails, AccordionSummary, Container, Typography } from '@mui/material';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { t } from '../i18n';
import { useAsync } from '../lib/useAsync';
import { label } from '../lib/labels';

/** Built-in answers, plus any notices the admin publishes */
const builtIn = () => [1, 2, 3, 4].map((i) => ({ q: t(`faq.q${i}`), a: t(`faq.a${i}`) }));

export default function FaqPage() {
	const { data } = useAsync(
		() => gql<{ getNotices: { list: { _id: string; noticeCategory: string; noticeTitle: string; noticeContent: string }[] } }>(Q.notices, { input: { page: 1, limit: 50, search: {} } }).then((d) => d.getNotices.list),
		[],
	);
	return (
		<Container maxWidth="md" sx={{ py: 5 }}>
			<Typography variant="h3" sx={{ mb: 3 }}>{t('faq.title')}</Typography>
			{[...builtIn().map((b) => ({ id: b.q, title: b.q, body: b.a, tag: 'FAQ' })), ...(data ?? []).map((n) => ({ id: n._id, title: n.noticeTitle, body: n.noticeContent, tag: label(n.noticeCategory) }))].map((item) => (
				<Accordion key={item.id} disableGutters elevation={0} sx={{ border: 1, borderColor: 'divider', mb: 1, borderRadius: '12px !important', '&:before': { display: 'none' } }}>
					<AccordionSummary expandIcon={<ExpandMoreRoundedIcon />}>
						<Typography fontWeight={700}>{item.title}</Typography>
					</AccordionSummary>
					<AccordionDetails>
						<Typography color="text.secondary" sx={{ whiteSpace: 'pre-wrap' }}>{item.body}</Typography>
					</AccordionDetails>
				</Accordion>
			))}
		</Container>
	);
}
