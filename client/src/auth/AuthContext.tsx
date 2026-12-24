import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { gql, tokenStore } from '../api/client';
import { Q } from '../api/queries';
import { Member } from '../lib/types';

interface AuthState {
	member: Member | null;
	ready: boolean; // true once we know whether someone is logged in
	login: (memberNick: string, memberPassword: string) => Promise<Member>;
	signup: (input: Record<string, unknown>) => Promise<Member>;
	logout: () => void;
	refresh: () => Promise<void>;
	setMember: (m: Member) => void;
	authOpen: false | 'login' | 'signup';
	openAuth: (mode?: 'login' | 'signup') => void;
	closeAuth: () => void;
}

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
	const [member, setMemberState] = useState<Member | null>(null);
	const [ready, setReady] = useState(false);
	const [authOpen, setAuthOpen] = useState<false | 'login' | 'signup'>(false);

	const setMember = useCallback((m: Member) => {
		if (m.accessToken) tokenStore.set(m.accessToken);
		setMemberState(m);
	}, []);

	const refresh = useCallback(async () => {
		if (!tokenStore.get()) {
			setMemberState(null);
			setReady(true);
			return;
		}
		try {
			const data = await gql<{ getMyProfile: Member }>(Q.myProfile);
			setMemberState(data.getMyProfile);
		} catch {
			tokenStore.clear(); // expired, blocked or the API is down: act as a guest
			setMemberState(null);
		} finally {
			setReady(true);
		}
	}, []);

	useEffect(() => {
		refresh();
	}, [refresh]);

	const login = useCallback(
		async (memberNick: string, memberPassword: string) => {
			const data = await gql<{ login: Member }>(Q.login, { input: { memberNick, memberPassword } });
			setMember(data.login);
			return data.login;
		},
		[setMember],
	);

	const signup = useCallback(
		async (input: Record<string, unknown>) => {
			const data = await gql<{ signup: Member }>(Q.signup, { input });
			setMember(data.signup);
			return data.signup;
		},
		[setMember],
	);

	const logout = useCallback(() => {
		tokenStore.logout();
		setMemberState(null);
	}, []);

	useEffect(() => tokenStore.watch(() => setMemberState(null)), []);

	const value = useMemo<AuthState>(
		() => ({
			member,
			ready,
			login,
			signup,
			logout,
			refresh,
			setMember,
			authOpen,
			openAuth: (mode = 'login') => setAuthOpen(mode),
			closeAuth: () => setAuthOpen(false),
		}),
		[member, ready, login, signup, logout, refresh, setMember, authOpen],
	);

	return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthState {
	const ctx = useContext(AuthContext);
	if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
	return ctx;
}
