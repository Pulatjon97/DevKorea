import { ObjectId } from 'bson';
import { escapeRegex, getSerialForImage, shapeIntoMongoObjectId } from './config';

describe('config helpers', () => {
	it('shapeIntoMongoObjectId turns a valid string into an ObjectId', () => {
		const id = '507f1f77bcf86cd799439011';
		const result = shapeIntoMongoObjectId(id);
		expect(result).toBeInstanceOf(ObjectId);
		expect(String(result)).toBe(id);
	});

	it('shapeIntoMongoObjectId leaves an ObjectId as it is', () => {
		const id = new ObjectId();
		expect(shapeIntoMongoObjectId(id)).toBe(id);
	});

	it('shapeIntoMongoObjectId rejects bad strings with a 400', () => {
		expect(() => shapeIntoMongoObjectId('hello')).toThrow('Invalid id format!');
	});

	it('escapeRegex makes user text safe for RegExp', () => {
		expect(new RegExp(escapeRegex('a.b*c')).test('axbbc')).toBe(false);
		expect(new RegExp(escapeRegex('a.b*c')).test('a.b*c')).toBe(true);
	});

	it('getSerialForImage keeps the extension and makes a unique name', () => {
		const a = getSerialForImage('Photo.PNG');
		const b = getSerialForImage('Photo.PNG');
		expect(a).toMatch(/^[0-9a-f-]{36}\.png$/);
		expect(a).not.toBe(b);
	});
});
