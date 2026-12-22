import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The website runs on 5174 (Verso uses 5173) and forwards API calls to the NestJS server on 3010.
export default defineConfig({
	plugins: [react()],
	server: {
		port: 5174,
		strictPort: true,
		open: false,
		proxy: {
			'/graphql': 'http://localhost:3010',
			'/uploads': 'http://localhost:3010',
		},
	},
});
