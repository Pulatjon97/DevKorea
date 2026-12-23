import { AppBar, Badge, Box, Button, Container, Divider, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Stack, Toolbar, Tooltip, Typography } from '@mui/material';
import NotificationsNoneRoundedIcon from '@mui/icons-material/NotificationsNoneRounded';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import DashboardOutlinedIcon from '@mui/icons-material/DashboardOutlined';
import AdminPanelSettingsOutlinedIcon from '@mui/icons-material/AdminPanelSettingsOutlined';
import AddCircleOutlineRoundedIcon from '@mui/icons-material/AddCircleOutlineRounded';
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';
import WorkOutlineRoundedIcon from '@mui/icons-material/WorkOutlineRounded';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import TranslateRoundedIcon from '@mui/icons-material/TranslateRounded';
import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import { useEffect, useState } from 'react';
import { Link as RouterLink, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { gql } from '../api/client';
import { Q } from '../api/queries';
import { useAuth } from '../auth/AuthContext';
import { LANGUAGES, t, useLang } from '../i18n';
import { displayName } from '../lib/labels';
import { useThemeMode } from '../ThemeMode';
import { colors } from '../theme';
import { MemberAvatar } from './Bits';

export function Logo({ light }: { light?: boolean }) {
	return (
		<Stack component={RouterLink} to="/" direction="row" alignItems="center" gap={1} sx={{ textDecoration: 'none' }}>
			<Box component="img" src="/favicon.svg" alt="" sx={{ width: 32, height: 32 }} />
			<Typography sx={{ fontWeight: 800, fontSize: 21, letterSpacing: '-0.03em', color: light ? '#fff' : 'text.primary' }}>
				Dev<Box component="span" sx={{ color: colors.red }}>Korea</Box>
			</Typography>
		</Stack>
	);
}

const navItems = () => [
	{ to: '/jobs', label: t('nav.jobs') },
	{ to: '/companies', label: t('nav.companies') },
	{ to: '/talent', label: t('nav.developers') },
	{ to: '/community', label: t('nav.community') },
];

const navSx = { color: 'text.secondary', px: 1.5, '&.active': { color: 'tint.contrastText', bgcolor: 'tint.main' } };

/** Language menu + day/night button, also used by the footer-less mobile view */
function Preferences() {
	const { lang, setLang } = useLang();
	const { mode, toggle } = useThemeMode();
	const [anchor, setAnchor] = useState<HTMLElement | null>(null);
	const currentLang = LANGUAGES.find((l) => l.code === lang)!;

	return (
		<>
			<Tooltip title={t('common.language')}>
				<Button onClick={(e) => setAnchor(e.currentTarget)} startIcon={<TranslateRoundedIcon />} sx={{ color: 'text.secondary', minWidth: 0, px: 1.25 }}>
					<Box component="span" sx={{ display: { xs: 'none', lg: 'inline' } }}>{currentLang.name}</Box>
					<Box component="span" sx={{ display: { xs: 'inline', lg: 'none' } }}>{lang.toUpperCase()}</Box>
				</Button>
			</Tooltip>
			<Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
				{LANGUAGES.map((l) => (
					<MenuItem
						key={l.code}
						selected={l.code === lang}
						onClick={() => {
							setAnchor(null);
							setLang(l.code);
						}}
					>
						<ListItemIcon sx={{ fontSize: 20 }}>{l.flag}</ListItemIcon>
						<ListItemText>{l.name}</ListItemText>
						{l.code === lang && <CheckRoundedIcon fontSize="small" sx={{ ml: 2, color: 'primary.main' }} />}
					</MenuItem>
				))}
			</Menu>
			<Tooltip title={mode === 'light' ? t('common.dark') : t('common.light')}>
				<IconButton onClick={toggle} aria-label={mode === 'light' ? t('common.dark') : t('common.light')}>
					{mode === 'light' ? <DarkModeOutlinedIcon /> : <LightModeOutlinedIcon />}
				</IconButton>
			</Tooltip>
		</>
	);
}

export function Header() {
	const { member, openAuth, logout } = useAuth();
	const navigate = useNavigate();
	const location = useLocation();
	const [anchor, setAnchor] = useState<HTMLElement | null>(null);
	const [unread, setUnread] = useState(0);
	const NAV = navItems();

	// unread notifications: on login, on page change, and every 30 seconds
	useEffect(() => {
		if (!member) {
			setUnread(0);
			return;
		}
		let alive = true;
		const load = () =>
			gql<{ getNotifications: { unreadCount: number } }>(Q.unreadCount)
				.then((d) => alive && setUnread(d.getNotifications.unreadCount))
				.catch(() => {});
		load();
		const timer = setInterval(load, 30000);
		return () => {
			alive = false;
			clearInterval(timer);
		};
	}, [member, location.pathname]);

	const go = (path: string) => {
		setAnchor(null);
		navigate(path);
	};

	return (
		<AppBar
			position="sticky"
			elevation={0}
			sx={(theme) => ({
				bgcolor: theme.palette.mode === 'dark' ? 'rgba(19,26,46,.88)' : 'rgba(255,255,255,.92)',
				backdropFilter: 'blur(10px)',
				borderBottom: 1,
				borderColor: 'divider',
				color: 'text.primary',
			})}
		>
			<Container maxWidth="lg">
				<Toolbar disableGutters sx={{ gap: 2, minHeight: 68 }}>
					<Logo />
					<Stack direction="row" gap={0.5} sx={{ display: { xs: 'none', md: 'flex' } }}>
						{NAV.map((n) => (
							<Button key={n.to} component={NavLink} to={n.to} sx={navSx}>
								{n.label}
							</Button>
						))}
					</Stack>
					<Box sx={{ flex: 1 }} />
					<Preferences />
					{member?.memberType === 'COMPANY' && (
						<Button variant="contained" color="secondary" startIcon={<AddCircleOutlineRoundedIcon />} onClick={() => navigate('/post-job')} sx={{ display: { xs: 'none', sm: 'flex' } }}>
							{t('nav.postJob')}
						</Button>
					)}
					{member?.memberType === 'ADMIN' && (
						<Button variant="contained" startIcon={<AdminPanelSettingsOutlinedIcon />} onClick={() => navigate('/admin')} sx={{ display: { xs: 'none', sm: 'flex' } }}>
							{t('admin.title')}
						</Button>
					)}
					{member ? (
						<Stack direction="row" alignItems="center" gap={1}>
							<Tooltip title={t('nav.notifications')}>
								<IconButton onClick={() => navigate('/notifications')} aria-label={t('nav.notifications')}>
									<Badge badgeContent={unread} color="secondary" max={99}>
										<NotificationsNoneRoundedIcon />
									</Badge>
								</IconButton>
							</Tooltip>
							<IconButton onClick={(e) => setAnchor(e.currentTarget)} sx={{ p: 0.5 }}>
								<MemberAvatar member={member} size={36} square={member.memberType === 'COMPANY'} />
							</IconButton>
							<Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)} slotProps={{ paper: { sx: { minWidth: 230, mt: 1 } } }}>
								<Box sx={{ px: 2, py: 1 }}>
									<Typography fontWeight={700}>{displayName(member)}</Typography>
									<Typography variant="body2" color="text.secondary">
										@{member.memberNick} · {t(`role.${member.memberType}`)}
									</Typography>
								</Box>
								<Divider />
								{member.memberType === 'ADMIN' && (
									<MenuItem onClick={() => go('/admin')}>
										<ListItemIcon><AdminPanelSettingsOutlinedIcon fontSize="small" /></ListItemIcon> {t('admin.title')}
									</MenuItem>
								)}
								{member.memberType === 'COMPANY' ? (
									<MenuItem onClick={() => go('/dashboard')}>
										<ListItemIcon><DashboardOutlinedIcon fontSize="small" /></ListItemIcon> {t('nav.dashboard')}
									</MenuItem>
								) : (
									<MenuItem onClick={() => go('/me')}>
										<ListItemIcon><WorkOutlineRoundedIcon fontSize="small" /></ListItemIcon> {t('nav.myApplications')}
									</MenuItem>
								)}
								<MenuItem onClick={() => go('/profile')}>
									<ListItemIcon><EditOutlinedIcon fontSize="small" /></ListItemIcon> {t('nav.editProfile')}
								</MenuItem>
								<MenuItem onClick={() => go(`/members/${member._id}`)}>
									<ListItemIcon><PersonOutlineRoundedIcon fontSize="small" /></ListItemIcon> {t('nav.publicPage')}
								</MenuItem>
								<Divider />
								<MenuItem
									onClick={() => {
										setAnchor(null);
										logout();
										navigate('/');
									}}
								>
									<ListItemIcon><LogoutRoundedIcon fontSize="small" /></ListItemIcon> {t('nav.logout')}
								</MenuItem>
							</Menu>
						</Stack>
					) : (
						<Stack direction="row" gap={1}>
							<Button onClick={() => openAuth('login')} sx={{ whiteSpace: 'nowrap' }}>{t('nav.login')}</Button>
							<Button variant="contained" onClick={() => openAuth('signup')} sx={{ whiteSpace: 'nowrap', display: { xs: 'none', sm: 'flex' } }}>
								{t('nav.signup')}
							</Button>
						</Stack>
					)}
				</Toolbar>
				{/* mobile nav */}
				<Stack direction="row" gap={0.5} sx={{ display: { xs: 'flex', md: 'none' }, pb: 1, overflowX: 'auto' }}>
					{NAV.map((n) => (
						<Button key={n.to} size="small" component={NavLink} to={n.to} sx={{ ...navSx, whiteSpace: 'nowrap' }}>
							{n.label}
						</Button>
					))}
				</Stack>
			</Container>
		</AppBar>
	);
}

export function Footer() {
	const NAV = navItems();
	const link = { color: 'inherit', textDecoration: 'none', '&:hover': { color: '#fff' } };
	return (
		<Box component="footer" sx={(theme) => ({ bgcolor: theme.palette.mode === 'dark' ? '#070b17' : colors.navy, color: 'rgba(255,255,255,.7)', mt: 10, py: 6 })}>
			<Container maxWidth="lg">
				<Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={3}>
					<Box>
						<Logo light />
						<Typography sx={{ mt: 1.5, maxWidth: 380 }} variant="body2">{t('footer.tagline')}</Typography>
					</Box>
					<Stack direction="row" gap={6}>
						<Stack gap={1}>
							<Typography color="#fff" fontWeight={700}>{t('footer.explore')}</Typography>
							{NAV.map((n) => (
								<Typography key={n.to} component={RouterLink} to={n.to} variant="body2" sx={link}>{n.label}</Typography>
							))}
						</Stack>
						<Stack gap={1}>
							<Typography color="#fff" fontWeight={700}>{t('footer.help')}</Typography>
							<Typography component={RouterLink} to="/faq" variant="body2" sx={link}>{t('footer.faq')}</Typography>
						</Stack>
					</Stack>
				</Stack>
				<Typography variant="body2" sx={{ mt: 4, opacity: 0.6 }}>
					© {new Date().getFullYear()} DevKorea · {t('footer.builtWith')}
				</Typography>
			</Container>
		</Box>
	);
}
