import { Alert, Box, Button, Dialog, IconButton, Stack, Tab, Tabs, TextField, ThemeProvider, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import CodeRoundedIcon from '@mui/icons-material/CodeRounded';
import BusinessRoundedIcon from '@mui/icons-material/BusinessRounded';
import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { t } from '../i18n';
import { useToast } from '../lib/toast';
import { createAppTheme } from '../theme';
import { Logo } from './Header';
import { PaperFace, Role, Skyline, useApplicationMachine } from './AuthMachine';

/**
 * Login / sign up as an application machine:
 * drop a résumé (developer) or a job post (company) into the slot and the form prints out below.
 */
export function AuthDialog() {
	const { authOpen, closeAuth } = useAuth();
	return (
		<Dialog open={!!authOpen} onClose={closeAuth} fullScreen aria-label={t('auth.login')}>
			<AuthScene initialTab={authOpen || 'login'} />
		</Dialog>
	);
}

const WALLS = {
	light: { DEVELOPER: '#2f5fcd', COMPANY: '#cf3a43' },
	dark: { DEVELOPER: '#1b3271', COMPANY: '#6d1d2a' },
};
const EMPTY = { memberNick: '', memberPassword: '', memberPhone: '', companyName: '' };
const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

function AuthScene({ initialTab }: { initialTab: 'login' | 'signup' }) {
	const { closeAuth, login, signup } = useAuth();
	const toast = useToast();
	const [tab, setTab] = useState(initialTab);
	const [form, setForm] = useState(EMPTY);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [received, setReceived] = useState(false);
	const machine = useApplicationMachine(busy || received);
	const { role, phase, near } = machine;
	const type: Role = role ?? 'DEVELOPER';
	const open = phase === 'open';

	// the form is printed on white paper, so it stays light in night mode too
	const paperTheme = useMemo(() => createAppTheme('light'), []);

	const alive = useRef(true);
	useEffect(() => {
		alive.current = true;
		return () => {
			alive.current = false;
		};
	}, []);

	const set = (key: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });

	const submit = async (e: FormEvent) => {
		e.preventDefault();
		if (busy || received) return;
		setBusy(true);
		setError(null);
		try {
			let message: string;
			if (tab === 'login') {
				const m = await login(form.memberNick.trim(), form.memberPassword);
				message = t('auth.welcomeBack', { name: m.companyName || m.memberNick });
			} else {
				const input: Record<string, unknown> = {
					memberNick: form.memberNick.trim(),
					memberPassword: form.memberPassword,
					memberPhone: form.memberPhone.trim(),
					memberType: type,
				};
				if (type === 'COMPANY') input.companyName = form.companyName.trim();
				await signup(input);
				message = type === 'COMPANY' ? t('auth.welcomeCompany') : t('auth.welcomeDeveloper');
			}
			setReceived(true);
			await wait(1150); // let the stamp land
			toast(message);
			if (alive.current) closeAuth();
		} catch (err) {
			setError((err as Error).message);
		} finally {
			setBusy(false);
		}
	};

	const screen = received
		? t('auth.m.received')
		: busy
			? t('auth.m.checking')
			: error
				? t('auth.m.retry')
				: near
					? t('auth.m.letGo')
					: phase === 'feeding'
						? t('auth.m.reading')
						: open
							? t('auth.m.fill')
							: t('auth.m.insert');

	const paper = (kind: Role) => (
		<Box sx={{ position: 'relative', width: { xs: 118, md: 156 }, height: { xs: 154, md: 204 }, borderRadius: '6px', bgcolor: 'rgba(8,14,38,.16)' }}>
			<Box
				{...machine.paperProps(kind)}
				component="button"
				type="button"
				aria-label={kind === 'DEVELOPER' ? t('auth.m.resumeLabel') : t('auth.m.jobLabel')}
				sx={{
					position: 'absolute',
					inset: 0,
					zIndex: 5,
					p: 0,
					border: 0,
					borderRadius: '6px',
					bgcolor: '#fff',
					color: '#0f1b3d',
					font: 'inherit',
					textAlign: 'left',
					cursor: 'grab',
					touchAction: 'none',
					userSelect: 'none',
					WebkitUserSelect: 'none',
					willChange: 'transform',
					'&:active': { cursor: 'grabbing' },
					'&:focus-visible': { outline: '3px solid #fff', outlineOffset: 4 },
				}}
			>
				<PaperFace kind={kind} title={kind === 'DEVELOPER' ? t('auth.m.resume') : t('auth.m.job')} />
			</Box>
		</Box>
	);

	return (
		<Box sx={(th) => ({ position: 'absolute', inset: 0, overflow: 'hidden', color: '#fff', bgcolor: WALLS[th.palette.mode].DEVELOPER })}>
			{/* the wall turns red when a company walks in */}
			<Box
				aria-hidden
				sx={(th) => ({
					position: 'absolute',
					inset: 0,
					bgcolor: WALLS[th.palette.mode].COMPANY,
					clipPath: { xs: `circle(${type === 'COMPANY' ? 150 : 0}% at 50% 20%)`, md: `circle(${type === 'COMPANY' ? 150 : 0}% at 72% 24%)` },
					transition: 'clip-path .8s cubic-bezier(.6,0,.2,1)',
					'@media (prefers-reduced-motion: reduce)': { transition: 'none' },
				})}
			/>
			<Skyline lit={open} />

			<Box ref={machine.stageRef} sx={{ position: 'absolute', inset: 0, overflowX: 'hidden', overflowY: 'auto' }}>
				{/* left: what to do, and the two papers */}
				<Box
					sx={{
						position: 'absolute',
						zIndex: 3,
						left: { xs: 20, md: '8vw' },
						right: { xs: 20, md: 'auto' },
						width: { md: '36vw' },
						top: { xs: 68, md: 'max(72px, 17vh)' },
						transition: 'opacity .25s, visibility .25s',
						opacity: { xs: open ? 0 : 1, md: 1 },
						visibility: { xs: open ? 'hidden' : 'visible', md: 'visible' },
					}}
				>
					<Typography component="h2" sx={{ fontWeight: 800, fontSize: { xs: 29, md: 'clamp(34px, 3.6vw, 52px)' }, lineHeight: 1.08, letterSpacing: '-0.03em', textWrap: 'balance' }}>
						{open ? (type === 'COMPANY' ? t('auth.m.titleCompany') : t('auth.m.titleDeveloper')) : t('auth.m.title')}
					</Typography>
					<Typography sx={{ mt: 1.25, fontSize: { xs: 15.5, md: 18 }, lineHeight: 1.45, maxWidth: '40ch' }}>
						{open ? t('auth.m.swap') : t('auth.m.sub')}
					</Typography>
					<Stack direction="row" gap={{ xs: 3, md: 4 }} sx={{ mt: { xs: 2.5, md: 5 }, justifyContent: { xs: 'center', md: 'flex-start' } }}>
						{paper('DEVELOPER')}
						{paper('COMPANY')}
					</Stack>
				</Box>

				{/* right: the machine, and the form it prints */}
				<Box
					sx={{
						position: 'relative',
						width: { xs: 'calc(100% - 32px)', md: '38vw' },
						maxWidth: 460,
						ml: { xs: 'auto', md: '54vw' },
						mr: 'auto',
						pb: 6,
						pt: open ? { xs: '64px', md: tab === 'login' ? 'max(56px, 13vh)' : '56px' } : { xs: 'max(446px, 62vh)', md: '46vh' },
						transition: 'padding-top .7s cubic-bezier(.5,0,.15,1)',
						'@media (prefers-reduced-motion: reduce)': { transition: 'none' },
					}}
				>
					<Box ref={machine.slotRef} sx={{ position: 'relative', zIndex: 2 }}>
						{/* slot lip */}
						<Box
							aria-hidden
							sx={{
								height: 14,
								mx: '26px',
								borderRadius: '8px 8px 0 0',
								bgcolor: '#26376b',
								boxShadow: near ? 'inset 0 -6px 0 #fff' : 'inset 0 -6px 0 #050a1c',
								transition: 'box-shadow .15s',
							}}
						/>
						<Stack direction="row" alignItems="center" justifyContent="space-between" gap={1.5} sx={{ position: 'relative', height: { xs: 88, md: 104 }, px: { xs: 2, md: 3 }, borderRadius: '18px 18px 10px 10px', bgcolor: '#0f1b3d' }}>
							<Box onClick={closeAuth}>
								<Logo light />
							</Box>
							<Box
								role="status"
								sx={{
									flex: '0 1 200px',
									minWidth: 0,
									minHeight: 46,
									display: 'flex',
									alignItems: 'center',
									justifyContent: 'center',
									textAlign: 'center',
									px: 1.25,
									borderRadius: '8px',
									bgcolor: error ? '#ffd9db' : received ? '#c9f3df' : '#dfe8ff',
									color: '#0f1b3d',
									fontWeight: 700,
									fontSize: { xs: 14, md: 15 },
									lineHeight: 1.2,
									transition: 'background-color .2s',
								}}
							>
								{screen}
							</Box>
							{/* rollers turn while paper moves */}
							{[-1, 1].map((side) => (
								<Box
									key={side}
									aria-hidden
									sx={{
										position: 'absolute',
										[side < 0 ? 'left' : 'right']: -9,
										top: 26,
										width: 18,
										height: 38,
										borderRadius: '6px',
										background: 'repeating-linear-gradient(#3a4d8a 0 3px, #1b2a58 3px 7px)',
										animation: phase === 'feeding' || machine.printing ? 'dk-roll .25s linear infinite' : 'none',
										'@keyframes dk-roll': { to: { backgroundPositionY: '7px' } },
									}}
								/>
							))}
						</Stack>
					</Box>

					<Box sx={{ overflow: open && !machine.printing ? 'visible' : 'hidden', mx: { xs: '12px', md: '22px' }, mt: '-4px', pt: '4px' }}>
						{role && (
							<ThemeProvider theme={paperTheme}>
								<Box
									ref={machine.formRef}
									sx={{
										position: 'relative',
										bgcolor: '#fff',
										color: 'text.primary',
										px: { xs: 2.25, md: 3.5 },
										pt: 1.5,
										pb: 4,
										visibility: open ? 'visible' : 'hidden',
										// torn-off bottom edge
										maskImage: 'conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg)',
										maskSize: '14px 100%',
										maskPosition: '50%',
									}}
								>
									<Tabs
										value={tab}
										onChange={(_, v) => {
											setTab(v);
											setError(null);
										}}
										variant="fullWidth"
										textColor={type === 'COMPANY' ? 'secondary' : 'primary'}
										indicatorColor={type === 'COMPANY' ? 'secondary' : 'primary'}
										sx={{ mb: 2.5 }}
									>
										<Tab value="login" label={t('auth.login')} />
										<Tab value="signup" label={t('auth.signup')} />
									</Tabs>
									<Box component="form" onSubmit={submit}>
										<Stack gap={2}>
											{tab === 'signup' && (
												<ToggleButtonGroup exclusive fullWidth value={type} onChange={(_, v) => v && machine.setRole(v)} size="small">
													<ToggleButton value="DEVELOPER" sx={{ gap: 1, lineHeight: 1.2 }}>
														<CodeRoundedIcon fontSize="small" /> {t('auth.developer')}
													</ToggleButton>
													<ToggleButton value="COMPANY" sx={{ gap: 1, lineHeight: 1.2 }}>
														<BusinessRoundedIcon fontSize="small" /> {t('auth.company')}
													</ToggleButton>
												</ToggleButtonGroup>
											)}
											{tab === 'signup' && type === 'COMPANY' && (
												<TextField label={t('auth.companyName')} value={form.companyName} onChange={set('companyName')} required />
											)}
											<TextField
												label={t('auth.nick')}
												value={form.memberNick}
												onChange={set('memberNick')}
												required
												autoComplete="username"
												inputRef={machine.firstFieldRef}
												helperText={tab === 'signup' ? t('auth.nickHelp') : undefined}
											/>
											<TextField
												label={t('auth.password')}
												type="password"
												value={form.memberPassword}
												onChange={set('memberPassword')}
												required
												autoComplete={tab === 'login' ? 'current-password' : 'new-password'}
												helperText={tab === 'signup' ? t('auth.passwordHelp') : undefined}
											/>
											{tab === 'signup' && (
												<TextField label={t('auth.phone')} placeholder="010-1234-5678" value={form.memberPhone} onChange={set('memberPhone')} required />
											)}
											{error && <Alert severity="error">{error}</Alert>}
											<Button type="submit" variant="contained" color={type === 'COMPANY' ? 'secondary' : 'primary'} size="large" disabled={busy || received}>
												{busy && !received ? t('auth.wait') : tab === 'login' ? t('auth.login') : t('auth.create')}
											</Button>
											{tab === 'login' && (
												<Typography variant="body2" color="text.secondary" textAlign="center">
													{t('auth.demo', { dev: 'john_dev', company: 'hanriver_tech', password: 'devkorea123' })}
												</Typography>
											)}
										</Stack>
									</Box>
									{received && (
										<Box
											aria-hidden
											sx={{
												position: 'absolute',
												inset: 0,
												display: 'grid',
												placeItems: 'center',
												bgcolor: 'rgba(255,255,255,.72)',
												'& > div': { animation: 'dk-stamp .32s cubic-bezier(.3,0,.4,1) both' },
												'@keyframes dk-stamp': {
													from: { opacity: 0, transform: 'rotate(-4deg) scale(2.4)' },
													'70%': { opacity: 1, transform: 'rotate(-11deg) scale(.95)' },
													to: { opacity: 1, transform: 'rotate(-11deg) scale(1)' },
												},
												'@media (prefers-reduced-motion: reduce)': { '& > div': { animation: 'none', transform: 'rotate(-11deg)' } },
											}}
										>
											<Box sx={{ px: 3, py: 1.25, border: '5px solid', borderRadius: '12px', color: '#d42f38', textAlign: 'center' }}>
												<Typography sx={{ fontWeight: 800, fontSize: 34, lineHeight: 1.1 }}>{t('auth.m.received')}</Typography>
												<Typography sx={{ fontWeight: 700, fontSize: 16 }}>{new Date().toLocaleDateString('sv-SE')}</Typography>
											</Box>
										</Box>
									)}
								</Box>
							</ThemeProvider>
						)}
					</Box>
				</Box>
			</Box>

			<IconButton onClick={closeAuth} aria-label={t('auth.m.close')} sx={{ position: 'absolute', zIndex: 10, top: 12, right: 12, color: '#fff', width: 44, height: 44 }}>
				<CloseRoundedIcon />
			</IconButton>
		</Box>
	);
}
