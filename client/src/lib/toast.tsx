import { Alert, Snackbar } from '@mui/material';
import { createContext, ReactNode, useCallback, useContext, useState } from 'react';

type Kind = 'success' | 'error' | 'info';
const ToastContext = createContext<(message: string, kind?: Kind) => void>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
	const [toast, setToast] = useState<{ message: string; kind: Kind; key: number } | null>(null);
	const show = useCallback((message: string, kind: Kind = 'success') => setToast({ message, kind, key: Date.now() }), []);

	return (
		<ToastContext.Provider value={show}>
			{children}
			<Snackbar
				key={toast?.key}
				open={!!toast}
				autoHideDuration={3500}
				onClose={() => setToast(null)}
				anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
			>
				<Alert severity={toast?.kind ?? 'info'} variant="filled" onClose={() => setToast(null)} sx={{ fontWeight: 600 }}>
					{toast?.message}
				</Alert>
			</Snackbar>
		</ToastContext.Provider>
	);
}

export const useToast = () => useContext(ToastContext);
