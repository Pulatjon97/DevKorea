import { Box, Button, CircularProgress, Container, Typography } from '@mui/material';
import { lazy, ReactNode, Suspense, useEffect } from 'react';
import { Link as RouterLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { t } from './i18n';
import { AuthDialog } from './components/AuthDialog';
import { Footer, Header } from './components/Header';
import { MemberType } from './lib/types';
import HomePage from './pages/HomePage';

// pages load on demand, so the first screen is fast
const JobsPage = lazy(() => import('./pages/JobsPage'));
const JobDetailPage = lazy(() => import('./pages/JobDetailPage'));
const CompaniesPage = lazy(() => import('./pages/CompaniesPage'));
const TalentPage = lazy(() => import('./pages/TalentPage'));
const MemberPage = lazy(() => import('./pages/MemberPage'));
const CommunityPage = lazy(() => import('./pages/CommunityPage'));
const ArticlePage = lazy(() => import('./pages/ArticlePage'));
const PostJobPage = lazy(() => import('./pages/PostJobPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const MyPage = lazy(() => import('./pages/MyPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const FaqPage = lazy(() => import('./pages/FaqPage'));

const Loading = () => (
	<Box sx={{ display: 'grid', placeItems: 'center', py: 12 }}>
		<CircularProgress />
	</Box>
);

/** Pages for logged-in members (optionally only some member types) */
function Private({ children, roles }: { children: ReactNode; roles?: MemberType[] }) {
	const { member, ready, openAuth } = useAuth();
	useEffect(() => {
		if (ready && !member) openAuth('login');
	}, [ready, member, openAuth]);
	if (!ready) return <Loading />;
	if (!member)
		return (
			<Container sx={{ py: 10, textAlign: 'center' }}>
				<Typography variant="h5">{t('common.loginToSee')}</Typography>
				<Button variant="contained" sx={{ mt: 2 }} onClick={() => openAuth('login')}>{t('nav.login')}</Button>
			</Container>
		);
	if (roles && !roles.includes(member.memberType)) return <Navigate to="/" replace />;
	return <>{children}</>;
}

function NotFound() {
	return (
		<Container sx={{ py: 12, textAlign: 'center' }}>
			<Typography variant="h2">404</Typography>
			<Typography color="text.secondary" sx={{ mt: 1 }}>{t('common.notFound')}</Typography>
			<Button component={RouterLink} to="/" variant="contained" sx={{ mt: 3 }}>{t('common.goHome')}</Button>
		</Container>
	);
}

export default function App() {
	const { pathname } = useLocation();
	useEffect(() => {
		window.scrollTo(0, 0);
	}, [pathname]);

	return (
		<Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
			<Header />
			<Box component="main" sx={{ flex: 1 }}>
				<Suspense fallback={<Loading />}>
					<Routes>
						<Route path="/" element={<HomePage />} />
						<Route path="/jobs" element={<JobsPage />} />
						<Route path="/jobs/:id" element={<JobDetailPage />} />
						<Route path="/companies" element={<CompaniesPage />} />
						<Route path="/talent" element={<TalentPage />} />
						<Route path="/members/:id" element={<MemberPage />} />
						<Route path="/community" element={<CommunityPage />} />
						<Route path="/community/:id" element={<ArticlePage />} />
						<Route path="/faq" element={<FaqPage />} />
						<Route path="/post-job" element={<Private roles={['COMPANY']}><PostJobPage /></Private>} />
						<Route path="/post-job/:id" element={<Private roles={['COMPANY', 'ADMIN']}><PostJobPage /></Private>} />
						<Route path="/dashboard" element={<Private roles={['COMPANY']}><DashboardPage /></Private>} />
						<Route path="/me" element={<Private roles={['DEVELOPER', 'ADMIN']}><MyPage /></Private>} />
						<Route path="/profile" element={<Private><ProfilePage /></Private>} />
						<Route path="/notifications" element={<Private><NotificationsPage /></Private>} />
						<Route path="/admin" element={<Private roles={['ADMIN']}><AdminPage /></Private>} />
						<Route path="*" element={<NotFound />} />
					</Routes>
				</Suspense>
			</Box>
			<Footer />
			<AuthDialog />
		</Box>
	);
}
