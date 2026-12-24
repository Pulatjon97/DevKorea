import { Type } from 'class-transformer';
import { Field, InputType, Int } from '@nestjs/graphql';
import {
	IsIn,
	IsInt,
	IsMongoId,
	IsNotEmpty,
	IsOptional,
	IsUrl,
	Length,
	Max,
	Min,
	ValidateNested,
} from 'class-validator';
import type { ObjectId } from 'mongoose';
import { ApplicationStatus } from '../../enums/application.enum';
import { Direction } from '../../enums/common.enum';
import { availableApplicationSorts, availableCompanyApplicationSorts } from '../../config';

@InputType()
export class ApplicationInput {
	@IsNotEmpty()
	@IsMongoId()
	@Field(() => String)
	jobId: ObjectId;

	@IsNotEmpty()
	@Length(20, 3000)
	@Field(() => String)
	coverLetter: string;

	@IsOptional()
	@IsUrl()
	@Field(() => String, { nullable: true })
	resumeUrl?: string;
}

@InputType()
class MyApplicationSearch {
	@IsOptional()
	@Field(() => ApplicationStatus, { nullable: true })
	applicationStatus?: ApplicationStatus;
}

/** A developer's own applications */
@InputType()
export class MyApplicationsInquiry {
	@IsNotEmpty()
	@IsInt()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@IsInt()
	@Min(1)
	@Max(100)
	@Field(() => Int)
	limit: number;

	@IsOptional()
	@IsIn(availableApplicationSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@ValidateNested()
	@Type(() => MyApplicationSearch)
	@Field(() => MyApplicationSearch)
	search: MyApplicationSearch;
}

@InputType()
class CompanyApplicationSearch {
	@IsOptional()
	@IsMongoId()
	@Field(() => String, { nullable: true, description: 'Only applications to this job' })
	jobId?: ObjectId;

	@IsOptional()
	@Field(() => ApplicationStatus, { nullable: true })
	applicationStatus?: ApplicationStatus;
}

/** A company's received applications */
@InputType()
export class CompanyApplicationsInquiry {
	@IsNotEmpty()
	@IsInt()
	@Min(1)
	@Field(() => Int)
	page: number;

	@IsNotEmpty()
	@IsInt()
	@Min(1)
	@Max(100)
	@Field(() => Int)
	limit: number;

	@IsOptional()
	@IsIn(availableCompanyApplicationSorts)
	@Field(() => String, { nullable: true })
	sort?: string;

	@IsOptional()
	@Field(() => Direction, { nullable: true })
	direction?: Direction;

	@IsNotEmpty()
	@ValidateNested()
	@Type(() => CompanyApplicationSearch)
	@Field(() => CompanyApplicationSearch)
	search: CompanyApplicationSearch;
}

/** A company moves an application forward (SUBMITTED -> REVIEWING -> INTERVIEW -> OFFER -> HIRED, or REJECTED) */
@InputType()
export class ApplicationStatusUpdate {
	@IsNotEmpty()
	@IsMongoId()
	@Field(() => String)
	_id: ObjectId;

	@IsNotEmpty()
	@Field(() => ApplicationStatus)
	applicationStatus: ApplicationStatus;

	@IsOptional()
	@Length(0, 1000)
	@Field(() => String, { nullable: true })
	companyNote?: string;
}
