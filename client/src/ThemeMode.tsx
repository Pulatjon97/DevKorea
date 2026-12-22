import { CssBaseline, ThemeProvider, useMediaQuery } from '@mui/material';
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { createAppTheme } from './theme';

type Mode = 'light' | 'dark';
const KEY = 'devkorea-theme';
const ModeContext = createContext<{ mode: Mode; toggle: () => void }>({ mode: 'light', toggle: () => {} });

const read = (): Mode | null => {
	try {
		const v = localStorage.getItem(KEY);
		return v === 'light' || v === 'dark' ? v : null;
	} catch {
		return null;
	}
};

/** Day / night mode. First visit follows the system setting; after a toggle we remember the choice. */
export function ThemeModeProvider({ children }: { children: ReactNode }) {
	const prefersDark = useMediaQuery('(prefers-color-scheme: dark)');
	const [mode, setMode] = useState<Mode>(() => read() ?? (window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'));

	useEffect(() => {
		if (!read()) setMode(prefersDark ? 'dark' : 'light');
	}, [prefersDark]);

	const value = useMemo(
		() => ({
			mode,
			toggle: () =>
				setMode((m) => {
					const next = m === 'light' ? 'dark' : 'light';
					try {
						localStorage.setItem(KEY, next);
					} catch {
						/* ignore */
					}
					return next;
				}),
		}),
		[mode],
	);
	const theme = useMemo(() => createAppTheme(mode), [mode]);

	return (
		<ModeContext.Provider value={value}>
			<ThemeProvider theme={theme}>
				<CssBaseline />
				{children}
			</ThemeProvider>
		</ModeContext.Provider>
	);
}

export const useThemeMode = () => useContext(ModeContext);
