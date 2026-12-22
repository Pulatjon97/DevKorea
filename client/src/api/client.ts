/** Tiny GraphQL client: fetch + Bearer token. No extra library needed. */
import { t } from '../i18n';

const TOKEN_KEY = 'devkorea-token';

export const tokenStore = {
	get: (): string | null => {
		try {
			return localStorage.getItem(TOKEN_KEY);
		} catch {
			return null;
		}
	},
	set: (token: string | null) => {
		try {
			if (token) localStorage.setItem(TOKEN_KEY, token);
			else localStorage.removeItem(TOKEN_KEY);
		} catch {
			/* private mode: token lives only in memory for this tab */
		}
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
