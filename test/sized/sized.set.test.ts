import {expect, test} from 'vite-plus/test';
import {SizedSet} from '../../src';
import {sizedFixture} from '../.fixtures/sized.fixture';

const {actualMax, joinSet, niceMax} = sizedFixture;

const values = ['a', 'b', 'c'];

test('add existing value', () => {
	const set = new SizedSet(3);

	set.add('a');
	set.add('b');
	set.add('c');
	set.add('b');

	expect(joinSet(set)).toBe('a; c; b');
});

test('add new value', () => {
	const set = new SizedSet(values);

	set.add('d');

	expect(set.full).toBe(false);
	expect(set.size).toBe(4);
	expect(joinSet(set)).toBe('a; b; c; d');
});

test('add when full', () => {
	const set = new SizedSet(2);

	set.add('a');
	set.add('b');
	set.add('c');

	expect(set.full).toBe(true);
	expect(set.size).toBe(2);
	expect(joinSet(set)).toBe('b; c');
});

test('create with maximum', () => {
	const set = new SizedSet(2);

	expect(set.full).toBe(false);
	expect(set.maximum).toBe(2);
	expect(set.size).toBe(0);
});

test('create with more values than maximum', () => {
	const set = new SizedSet([...values, 'd', 'e'], 3);

	expect(set.full).toBe(true);
	expect(set.maximum).toBe(3);
	expect(set.size).toBe(3);
	expect(joinSet(set)).toBe('c; d; e');
});

test('create with too large maximum', () => {
	expect(new SizedSet(actualMax + 1).maximum).toBe(actualMax);
});

test('create with values', () => {
	const set = new SizedSet(values);

	expect(set.full).toBe(false);
	expect(set.maximum).toBe(niceMax);
	expect(set.size).toBe(3);
	expect(joinSet(set)).toBe('a; b; c');
});

test('full', () => {
	const set = new SizedSet(2);

	set.add('a');

	expect(set.full).toBe(false);

	set.add('b');

	expect(set.full).toBe(true);
});

test('get', () => {
	const set = new SizedSet(values);

	expect(set.get('b')).toBe('b');
	expect(joinSet(set)).toBe('a; b; c');
});

test('get missing value', () => {
	const set = new SizedSet(values);

	expect(set.get('x')).toBeUndefined();
	expect(joinSet(set)).toBe('a; b; c');
});

test('get with update', () => {
	const set = new SizedSet(values);

	expect(set.get('b', true)).toBe('b');
	expect(joinSet(set)).toBe('a; c; b');

	// Updating the newest value changes nothing
	expect(set.get('b', true)).toBe('b');
	expect(joinSet(set)).toBe('a; c; b');
});
