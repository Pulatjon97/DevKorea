import { Alert, Box, Button, Dialog, DialogContent, Stack, Tab, Tabs, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import CodeRoundedIcon from '@mui/icons-material/CodeRounded';
import BusinessRoundedIcon from '@mui/icons-material/BusinessRounded';
import { ChangeEvent, FormEvent, useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthContext';
import { t } from '../i18n';
import { useToast } from '../lib/toast';
import { Logo } from './Header';

export function AuthDialog() {
	const { authOpen, closeAuth, login, signup } = useAuth();
	const toast = useToast();
	const [tab, setTab] = useState<'login' | 'signup'>('login');
	const [type, setType] = useState<'DEVELOPER' | 'COMPANY'>('DEVELOPER');
	const [form, setForm] = useState({ memberNick: '', memberPassword: '', memberPhone: '', companyName: '' });
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		if (authOpen) {
			setTab(authOpen);
			setError(null);
		}
	}, [authOpen]);

	const set = (key: keyof typeof form) => (e: ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value });

	const submit = async (e: FormEvent) => {
		e.preventDefault();
		setBusy(true);
		setError(null);
		try {
			if (tab === 'login') {
				const m = await login(form.memberNick.trim(), form.memberPassword);
				toast(t('auth.welcomeBack', { name: m.companyName || m.memberNick }));
			} else {
				const input: Record<string, unknown> = {
					memberNick: form.memberNick.trim(),
					memberPassword: form.memberPassword,
					memberPhone: form.memberPhone.trim(),
					memberType: type,
				};
				if (type === 'COMPANY') input.companyName = form.companyName.trim();
				await signup(input);
				toast(type === 'COMPANY' ? t('auth.welcomeCompany') : t('auth.welcomeDeveloper'));
			}
			setForm({ memberNick: '', memberPassword: '', memberPhone: '', companyName: '' });
			closeAuth();
		} catch (err) {
			setError((err as Error).message);
		} finally {
			setBusy(false);
		}
	};

	return (
		<Dialog open={!!authOpen} onClose={closeAuth} maxWidth="xs" fullWidth>
			<DialogContent sx={{ p: 4 }}>
				<Stack alignItems="center" sx={{ mb: 2 }}>
					<Logo />
				</Stack>
				<Tabs value={tab} onChange={(_, v) => setTab(v)} variant="fullWidth" sx={{ mb: 3 }}>
					<Tab value="login" label={t('auth.login')} />
					<Tab value="signup" label={t('auth.signup')} />
				</Tabs>
				<Box component="form" onSubmit={submit}>
					<Stack gap={2}>
						{tab === 'signup' && (
							<ToggleButtonGroup exclusive fullWidth value={type} onChange={(_, v) => v && setType(v)} size="small">
								<ToggleButton value="DEVELOPER" sx={{ gap: 1 }}>
									<CodeRoundedIcon fontSize="small" /> {t('auth.developer')}
								</ToggleButton>
								<ToggleButton value="COMPANY" sx={{ gap: 1 }}>
									<BusinessRoundedIcon fontSize="small" /> {t('auth.company')}
								</ToggleButton>
							</ToggleButtonGroup>
						)}
						{tab === 'signup' && type === 'COMPANY' && (
							<TextField label={t('auth.companyName')} value={form.companyName} onChange={set('companyName')} required autoFocus />
						)}
						<TextField
							label={t('auth.nick')}
							value={form.memberNick}
							onChange={set('memberNick')}
							required
							autoComplete="username"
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
						<Button type="submit" variant="contained" size="large" disabled={busy}>
							{busy ? t('auth.wait') : tab === 'login' ? t('auth.login') : t('auth.create')}
						</Button>
						{tab === 'login' && (
							<Typography variant="body2" color="text.secondary" textAlign="center">
								{t('auth.demo', { dev: 'aziz_dev', company: 'hanriver_tech', password: 'devkorea123' })}
							</Typography>
						)}
					</Stack>
				</Box>
			</DialogContent>
		</Dialog>
	);
}
