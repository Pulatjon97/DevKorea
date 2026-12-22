import { Field, ObjectType, Query, Resolver } from '@nestjs/graphql';

@ObjectType()
export class Health {
	@Field()
	status: string;

	@Field()
	service: string;

	@Field(() => Date)
	time: Date;
}

@Resolver()
export class AppResolver {
	@Query(() => Health)
	public health(): Health {
		return { status: 'ok', service: 'DevKorea API', time: new Date() };
	}
}
