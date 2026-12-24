import { existsSync } from 'fs';
import { join } from 'path';
import * as express from 'express';

const API_PATHS = /^\/(graphql|uploads|health)(\/|$)/;

/** Serves the built website (client/dist), so the API and the website share one address online */
export function serveWebsite(app: { use: (...args: any[]) => unknown }, folder = join(process.cwd(), 'client/dist')): boolean {
	const page = join(folder, 'index.html');
	if (!existsSync(page)) return false; // not built yet: only the API runs

	app.use(express.static(folder));
	// React Router: every other page address opens the app
	app.use((req: express.Request, res: express.Response, next: express.NextFunction) => {
		const isPage = req.method === 'GET' && !API_PATHS.test(req.path) && !!req.accepts('html');
		if (isPage && !req.path.includes('.')) return res.sendFile(page);
		next();
	});
	return true;
}
