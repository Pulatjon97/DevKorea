import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { LikeService } from './like.service';
import { LikeGroup } from '../../libs/enums/like.enum';

const exec = (value: unknown) => ({ exec: jest.fn().mockResolvedValue(value) });

describe('LikeService.toggleLike', () => {
	let service: LikeService;
	const likeModel = { findOneAndDelete: jest.fn(), create: jest.fn() };
	const input = { memberId: 'm1' as any, likeRefId: 'j1' as any, likeGroup: LikeGroup.JOB };

	beforeEach(async () => {
		jest.resetAllMocks();
		const moduleRef = await Test.createTestingModule({
			providers: [LikeService, { provide: getModelToken('Like'), useValue: likeModel }],
		}).compile();
		service = moduleRef.get(LikeService);
	});

	it('likes when there was no like (+1)', async () => {
		likeModel.findOneAndDelete.mockReturnValue(exec(null));
		likeModel.create.mockResolvedValue({});
		await expect(service.toggleLike(input)).resolves.toBe(1);
		expect(likeModel.create).toHaveBeenCalledWith(input);
	});

	it('unlikes when a like existed (-1)', async () => {
		likeModel.findOneAndDelete.mockReturnValue(exec({ _id: 'x' }));
		await expect(service.toggleLike(input)).resolves.toBe(-1);
		expect(likeModel.create).not.toHaveBeenCalled();
	});

	it('returns 0 when a parallel click already created the like', async () => {
		likeModel.findOneAndDelete.mockReturnValue(exec(null));
		likeModel.create.mockRejectedValue({ code: 11000 });
		await expect(service.toggleLike(input)).resolves.toBe(0);
	});
});
