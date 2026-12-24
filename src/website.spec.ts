import { mkdtempSync, writeFileSync } from 'fs';
import { AddressInfo } from 'net';
import { tmpdir } from 'os';
import { join } from 'path';
import express = require('express');
import { serveWebsite } from './website';

describe('serveWebsite', () => {
	const folder = mkdtempSync(join(tmpdir(), 'website-'));
	writeFileSync(join(folder, 'index.html'), 'the app');
	writeFileSync(join(folder, 'main.js'), 'the script');
	const app = express();
	serveWebsite(app, folder);
	app.use((_req, res) => res.status(404).send('from the API'));
	const server = app.listen(0);
	afterAll(() => server.close());

	const get = async (path: string, init: RequestInit = {}) => {
		const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}${path}`;
		return (await fetch(url, { headers: { accept: 'text/html' }, ...init })).text();
	};

	it('opens the app on every page address', async () => {
		expect(await get('/')).toBe('the app');
		expect(await get('/jobs/123')).toBe('the app');
		expect(await get('/main.js')).toBe('the script');
	});

	it('leaves API addresses and missing files to the API', async () => {
		for (const path of ['/graphql', '/health', '/uploads/a.png', '/assets/missing.js']) {
			expect(await get(path)).toBe('from the API');
		}
		expect(await get('/jobs', { method: 'POST' })).toBe('from the API');
	});

	it('does nothing when the website is not built', () => {
		expect(serveWebsite(express(), join(folder, 'nothing'))).toBe(false);
	});
});
