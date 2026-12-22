import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
	/** For uptime checks and load balancers: GET /health */
	@Get('health')
	public health() {
		return { status: 'ok', service: 'DevKorea API', time: new Date().toISOString() };
	}
}
