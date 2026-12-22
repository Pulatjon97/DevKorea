import { BadRequestException, UseGuards } from '@nestjs/common';
import { Args, Mutation, Resolver } from '@nestjs/graphql';
import { createWriteStream, mkdirSync } from 'fs';
import { GraphQLUpload } from 'graphql-upload';
import type { FileUpload } from 'graphql-upload';
import { Message } from '../../libs/enums/common.enum';
import { getSerialForImage, uploadTargets, validMimeTypes } from '../../libs/config';
import { AuthGuard } from '../auth/guards/auth.guard';

const MAX_IMAGES = 10;

@Resolver()
export class UploadResolver {
	/** Saves one image and returns its URL path, e.g. "uploads/member/<uuid>.png" */
	@UseGuards(AuthGuard)
	@Mutation(() => String)
	public async imageUploader(
		@Args({ name: 'file', type: () => GraphQLUpload }) file: FileUpload,
		@Args('target') target: string,
	): Promise<string> {
		this.checkTarget(target);
		return await this.saveImage(file, target);
	}

	@UseGuards(AuthGuard)
	@Mutation(() => [String])
	public async imagesUploader(
		@Args('files', { type: () => [GraphQLUpload] }) files: Promise<FileUpload>[],
		@Args('target') target: string,
	): Promise<string[]> {
		this.checkTarget(target);
		if (files.length > MAX_IMAGES) throw new BadRequestException(`Upload at most ${MAX_IMAGES} images at once!`);

		const uploads = await Promise.all(files);
		return await Promise.all(uploads.map((file) => this.saveImage(file, target)));
	}

	private checkTarget(target: string): void {
		if (!uploadTargets.includes(target)) {
			throw new BadRequestException(`target must be one of: ${uploadTargets.join(', ')}`);
		}
	}

	private async saveImage(file: FileUpload, target: string): Promise<string> {
		const { filename, mimetype, createReadStream } = file;
		if (!filename) throw new BadRequestException(Message.UPLOAD_FAILED);
		if (!validMimeTypes.includes(mimetype)) throw new BadRequestException(Message.PROVIDE_ALLOWED_FORMAT);

		mkdirSync(`uploads/${target}`, { recursive: true });
		const url = `uploads/${target}/${getSerialForImage(filename)}`;

		await new Promise<void>((resolve, reject) => {
			createReadStream()
				.pipe(createWriteStream(url))
				.on('finish', () => resolve())
				.on('error', () => reject(new BadRequestException(Message.UPLOAD_FAILED)));
		});
		return url;
	}
}
