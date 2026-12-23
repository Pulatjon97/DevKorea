import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Field, Int, ObjectType } from '@nestjs/graphql';
import { JobService } from '../job/job.service';
import { MemberService } from '../member/member.service';

@ObjectType()
export class BatchResult {
	@Field(() => Int)
	closedJobs: number;

	@Field(() => Int)
	rankedJobs: number;

	@Field(() => Int)
	rankedMembers: number;

	@Field(() => Date)
	finishedAt: Date;
}

/** Background work. Turn it off with BATCH_ENABLED=false (e.g. when running several API instances). */
@Injectable()
export class BatchService {
	private readonly logger = new Logger('Batch');

	constructor(
		private readonly jobService: JobService,
		private readonly memberService: MemberService,
	) {}

	private get enabled(): boolean {
		return process.env.BATCH_ENABLED !== 'false';
	}

	/** Every 10 minutes: close jobs whose deadline passed */
	@Cron(CronExpression.EVERY_10_MINUTES, { name: 'close-expired-jobs' })
	public async closeExpiredJobsCron(): Promise<void> {
		if (!this.enabled) return;
		const closed = await this.jobService.closeExpiredJobs();
		if (closed) this.logger.log(`Closed ${closed} expired job(s)`);
	}

	/** Every 10 minutes: freezes that are over end by themselves */
	@Cron(CronExpression.EVERY_10_MINUTES, { name: 'lift-expired-freezes' })
	public async liftExpiredFreezesCron(): Promise<void> {
		if (!this.enabled) return;
		const lifted = await this.memberService.liftExpiredFreezes();
		if (lifted) this.logger.log(`Unfroze ${lifted} member(s)`);
	}

	/** Every night at 03:00 Korea time: refresh rankings */
	@Cron('0 0 3 * * *', { name: 'recalculate-ranks', timeZone: 'Asia/Seoul' })
	public async recalculateRanksCron(): Promise<void> {
		if (!this.enabled) return;
		const result = await this.runAll();
		this.logger.log(`Ranks updated: ${result.rankedJobs} jobs, ${result.rankedMembers} members`);
	}

	/** Runs everything now (also used by the admin mutation) */
	public async runAll(): Promise<BatchResult> {
		const closedJobs = await this.jobService.closeExpiredJobs();
		await this.memberService.liftExpiredFreezes();
		const [rankedJobs, rankedMembers] = await Promise.all([
			this.jobService.recalculateJobRanks(),
			this.memberService.recalculateMemberRanks(),
		]);
		return { closedJobs, rankedJobs, rankedMembers, finishedAt: new Date() };
	}
}
