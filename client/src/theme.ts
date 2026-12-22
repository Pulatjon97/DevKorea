import { alpha, createTheme, PaletteMode } from '@mui/material/styles';

/** Brand colours, the same in day and night mode */
export const colors = {
	navy: '#0f1b3d',
	red: '#e8484f',
	blue: '#3b6fe0',
	green: '#16a36a',
	amber: '#d68a00',
};

declare module '@mui/material/styles' {
	interface Palette {
		soft: Palette['primary']; // subtle panel background
		tint: Palette['primary']; // selected / highlighted background + its text colour
		good: Palette['primary']; // "visa sponsor" / positive badges
		bad: Palette['primary']; // "English OK" accent / negative badges
	}
	interface PaletteOptions {
		soft?: PaletteOptions['primary'];
		tint?: PaletteOptions['primary'];
		good?: PaletteOptions['primary'];
		bad?: PaletteOptions['primary'];
	}
}

export const createAppTheme = (mode: PaletteMode) => {
	const dark = mode === 'dark';
	return createTheme({
		palette: {
			mode,
			primary: { main: dark ? '#6b93ff' : colors.blue, dark: '#2c57b8' },
			secondary: { main: colors.red },
			success: { main: colors.green },
			warning: { main: colors.amber },
			background: dark ? { default: '#0b1020', paper: '#131a2e' } : { default: '#f6f7fb', paper: '#ffffff' },
			text: dark ? { primary: '#e8ecf6', secondary: '#9aa3b8' } : { primary: '#141a2e', secondary: '#5b6378' },
			divider: dark ? 'rgba(255,255,255,.10)' : '#e4e7f0',
			soft: dark ? { main: '#182038', contrastText: '#e8ecf6' } : { main: '#f3f5fa', contrastText: '#141a2e' },
			tint: dark ? { main: alpha('#6b93ff', 0.16), contrastText: '#c9d6ff' } : { main: '#eef2fc', contrastText: '#1c2b57' },
			good: dark ? { main: alpha(colors.green, 0.18), contrastText: '#6fe0ae' } : { main: '#e3f7ef', contrastText: '#0f7d52' },
			bad: dark ? { main: alpha(colors.red, 0.18), contrastText: '#ff9a9f' } : { main: '#fdecec', contrastText: '#c0353b' },
		},
		shape: { borderRadius: 12 },
		typography: {
			fontFamily: '"DM Sans", system-ui, -apple-system, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif',
			h1: { fontWeight: 800, letterSpacing: '-0.03em' },
			h2: { fontWeight: 800, letterSpacing: '-0.02em' },
			h3: { fontWeight: 700, letterSpacing: '-0.02em' },
			h4: { fontWeight: 700, letterSpacing: '-0.01em' },
			h5: { fontWeight: 700 },
			h6: { fontWeight: 700 },
			button: { textTransform: 'none', fontWeight: 600 },
		},
		components: {
			MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { borderRadius: 10 } } },
			MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' } } },
			MuiCard: { defaultProps: { variant: 'outlined' } },
			MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
			MuiTextField: { defaultProps: { size: 'small' } },
			MuiSelect: { defaultProps: { size: 'small' } },
			MuiCssBaseline: {
				styleOverrides: {
					body: { transition: 'background-color .2s' },
					// Korean breaks lines between words, not inside them
					':lang(ko)': { wordBreak: 'keep-all', overflowWrap: 'anywhere' },
					'.MuiButton-root': { whiteSpace: 'nowrap' },
				},
			},
		},
	});
};
