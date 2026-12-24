/** Tiny GraphQL client: fetch + Bearer token. No extra library needed. */
import { t } from '../i18n';

const TOKEN_KEY = 'devkorea-token';

const LOGOUT_KEY = 'devkorea-logout';

/** The member id inside a JWT (only read here; the server is the one that verifies it) */
const ownerOf = (token: string | null): string | null => {
	try {
		return JSON.parse(atob(token!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))._id ?? null;
	} catch {
		return null;
	}
};

/**
 * Every tab keeps its own login, so a company and a developer can be open side by side.
 *   sessionStorage: this tab's token, survives a refresh ('' = logged out in this tab)
 *   localStorage:   the last login, only used as the start value of a new tab
 */
export const tokenStore = {
	get: (): string | null => {
		try {
			const mine = sessionStorage.getItem(TOKEN_KEY);
			if (mine !== null) return mine || null;
			const last = localStorage.getItem(TOKEN_KEY);
			if (last) sessionStorage.setItem(TOKEN_KEY, last); // from now on this tab keeps this account
			return last;
		} catch {
			return null;
		}
	},
	set: (token: string) => {
		try {
			sessionStorage.setItem(TOKEN_KEY, token);
			localStorage.setItem(TOKEN_KEY, token);
		} catch {
			/* private mode without storage */
		}
	},
	/** Forget this tab's login. Another account's last login is left alone. */
	clear: () => {
		try {
			const mine = tokenStore.get();
			sessionStorage.setItem(TOKEN_KEY, '');
			if (ownerOf(mine) === ownerOf(localStorage.getItem(TOKEN_KEY))) localStorage.removeItem(TOKEN_KEY);
		} catch {
			/* ignore */
		}
	},
	/** Log out, and tell other tabs with the SAME account to do it too */
	logout: () => {
		const owner = ownerOf(tokenStore.get());
		tokenStore.clear();
		try {
			if (owner) localStorage.setItem(LOGOUT_KEY, `${owner}:${Date.now()}`);
		} catch {
			/* ignore */
		}
	},
	/** Runs `onLogout` when this tab's account was logged out in another tab */
	watch: (onLogout: () => void): (() => void) => {
		const listener = (e: StorageEvent) => {
			const owner = ownerOf(tokenStore.get());
			if (e.key !== LOGOUT_KEY || !owner || e.newValue?.split(':')[0] !== owner) return;
			tokenStore.clear();
			onLogout();
		};
		window.addEventListener('storage', listener);
		return () => window.removeEventListener('storage', listener);
	},
};

export class ApiError extends Error {
	constructor(
		message: string,
		public status?: number,
		public code?: string,
	) {
		super(message);
	}
}

export async function gql<T = any>(query: string, variables: Record<string, unknown> = {}): Promise<T> {
	const token = tokenStore.get();
	let res: Response;
	try {
		res = await fetch('/graphql', {
			method: 'POST',
			headers: {
				'Content-Type': 'application/json',
				...(token ? { Authorization: `Bearer ${token}` } : {}),
			},
			body: JSON.stringify({ query, variables }),
		});
	} catch {
		throw new ApiError(t('common.apiDown'));
	}

	let body: { data?: T; errors?: { message: string; extensions?: { status?: number; code?: string } }[] };
	try {
		body = await res.json();
	} catch {
		throw new ApiError(t('common.apiDown'), res.status);
	}

	if (body.errors?.length) {
		const [first] = body.errors;
		throw new ApiError(first.message, first.extensions?.status, first.extensions?.code);
	}
	return body.data as T;
}

/** Image upload uses the GraphQL multipart spec (graphql-upload on the server) */
export async function uploadImage(file: File, target: 'member' | 'job' | 'article'): Promise<string> {
	const form = new FormData();
	form.append(
		'operations',
		JSON.stringify({
			query: 'mutation ($file: Upload!, $target: String!) { imageUploader(file: $file, target: $target) }',
			variables: { file: null, target },
		}),
	);
	form.append('map', JSON.stringify({ '0': ['variables.file'] }));
	form.append('0', file);

	const token = tokenStore.get();
	const res = await fetch('/graphql', {
		method: 'POST',
		headers: { 'apollo-require-preflight': 'true', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
		body: form,
	});
	const body = await res.json();
	if (body.errors?.length) throw new ApiError(body.errors[0].message);
	return body.data.imageUploader as string;
}
