import { UseGuards } from '@nestjs/common';
import { Mutation, Resolver } from '@nestjs/graphql';
import { MemberType } from '../../libs/enums/member.enum';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { BatchResult, BatchService } from './batch.service';

@Resolver()
export class BatchResolver {
	constructor(private readonly batchService: BatchService) {}

	/** ADMIN: run the scheduled jobs now (handy for demos and testing) */
	@Roles(MemberType.ADMIN)
	@UseGuards(RolesGuard)
	@Mutation(() => BatchResult)
	public async runBatchByAdmin(): Promise<BatchResult> {
		return await this.batchService.runAll();
	}
}
