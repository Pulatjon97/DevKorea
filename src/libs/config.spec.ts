import { ObjectId } from 'bson';
import { FreezePeriod } from './enums/member.enum';
import { escapeRegex, freezeEnd, getSerialForImage, shapeIntoMongoObjectId } from './config';

describe('config helpers', () => {
	it.each([
		[FreezePeriod.ONE_WEEK, '2026-12-28T09:00:00.000Z', '2027-01-04T09:00:00.000Z'],
		[FreezePeriod.ONE_MONTH, '2027-01-31T09:00:00.000Z', '2027-02-28T09:00:00.000Z'],
		[FreezePeriod.THREE_MONTHS, '2026-12-23T09:00:00.000Z', '2027-03-23T09:00:00.000Z'],
	])('freezeEnd: %s from %s ends %s', (period, from, end) => {
		expect(freezeEnd(period, new Date(from)).toISOString()).toBe(end);
	});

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
