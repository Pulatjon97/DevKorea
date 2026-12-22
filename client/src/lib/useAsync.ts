import { DependencyList, useCallback, useEffect, useState } from 'react';

/** Runs an async loader and keeps { data, loading, error }. Call reload() to fetch again. */
export function useAsync<T>(loader: () => Promise<T>, deps: DependencyList) {
	const [data, setData] = useState<T | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	// eslint-disable-next-line react-hooks/exhaustive-deps
	const run = useCallback(loader, deps);

	const reload = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			setData(await run());
		} catch (err) {
			setError((err as Error).message);
		} finally {
			setLoading(false);
		}
	}, [run]);

	useEffect(() => {
		reload();
	}, [reload]);

	return { data, setData, loading, error, reload };
}
