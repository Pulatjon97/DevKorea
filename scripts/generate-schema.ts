/**
 * Writes the full GraphQL schema to schema.gql (no database needed).
 * Frontend developers and reviewers can read the API without running it.
 *   npm run schema
 */
import { writeFileSync } from 'fs';
import { GraphQLSchemaHost } from '@nestjs/graphql';
import { printSchema } from 'graphql';
import { createOfflineApp } from '../test/utils/offline-app';

(async () => {
	const app = await createOfflineApp();
	const { schema } = app.get(GraphQLSchemaHost);
	writeFileSync('schema.gql', printSchema(schema) + '\n');
	console.log(
		`schema.gql written: ${Object.keys(schema.getQueryType().getFields()).length} queries, ${
			Object.keys(schema.getMutationType().getFields()).length
		} mutations`,
	);
	await app.close();
	process.exit(0);
})().catch((err) => {
	console.error(err);
	process.exit(1);
});
