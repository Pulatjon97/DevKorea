import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { en, Dict, MessageKey } from './en';
import { ko } from './ko';
import { uz } from './uz';
import { ru } from './ru';

export type Lang = 'en' | 'ko' | 'uz' | 'ru';
export const LANGUAGES: { code: Lang; name: string; flag: string }[] = [
	{ code: 'en', name: 'English', flag: '🇬🇧' },
	{ code: 'ko', name: '한국어', flag: '🇰🇷' },
	{ code: 'uz', name: "O'zbekcha", flag: '🇺🇿' },
	{ code: 'ru', name: 'Русский', flag: '🇷🇺' },
];
const DICTS: Record<Lang, Dict> = { en, ko, uz, ru };
const LOCALES: Record<Lang, string> = { en: 'en-US', ko: 'ko-KR', uz: 'uz-Latn-UZ', ru: 'ru-RU' };
const KEY = 'devkorea-lang';

const detect = (): Lang => {
	try {
		const saved = localStorage.getItem(KEY) as Lang | null;
		if (saved && saved in DICTS) return saved;
	} catch {
		/* ignore */
	}
	const browser = (navigator.language || 'en').slice(0, 2) as Lang;
	return browser in DICTS ? browser : 'en';
};

/** The active language lives here too, so plain helpers (labels, dates) can translate without hooks */
let current: Lang = detect();
export const getLang = () => current;
export const getLocale = () => LOCALES[current];

/**
 * Translate a key. Variables use {name}: t('jobs.count', { n: 5 }).
 * Falls back to English, then to the key itself.
 */
export function t(key: MessageKey | string, vars?: Record<string, string | number>): string {
	let text = (DICTS[current] as Record<string, string>)[key] ?? (en as Record<string, string>)[key] ?? key;
	if (vars) for (const [k, v] of Object.entries(vars)) text = text.split(`{${k}}`).join(String(v));
	return text;
}

/** Plural-aware: picks key_one / key_few / key_many / key_other for the active language */
export function tp(key: string, n: number, vars?: Record<string, string | number>): string {
	const rule = new Intl.PluralRules(LOCALES[current]).select(n);
	const dict = DICTS[current] as Record<string, string>;
	const k = dict[`${key}_${rule}`] !== undefined ? `${key}_${rule}` : `${key}_other`;
	return t(k, { n, ...vars });
}

/** Does this key exist (used for optional enum translations)? */
export const has = (key: string) => key in DICTS[current] || key in en;

const LangContext = createContext<{ lang: Lang; setLang: (l: Lang) => void }>({ lang: current, setLang: () => {} });

export function I18nProvider({ children }: { children: ReactNode }) {
	const [lang, setLangState] = useState<Lang>(current);

	useEffect(() => {
		document.documentElement.lang = lang;
	}, [lang]);

	const value = useMemo(
		() => ({
			lang,
			setLang: (l: Lang) => {
				current = l;
				try {
					localStorage.setItem(KEY, l);
				} catch {
					/* ignore */
				}
				setLangState(l);
			},
		}),
		[lang],
	);

	// key={lang}: everything below re-renders in the new language
	return (
		<LangContext.Provider value={value}>
			<div key={lang} style={{ display: 'contents' }}>
				{children}
			</div>
		</LangContext.Provider>
	);
}

export const useLang = () => useContext(LangContext);
