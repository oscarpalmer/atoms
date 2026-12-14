import {expect, test} from 'vite-plus/test';
import {fromQuery, toQuery} from '../src';
import {tryEncode} from '../src/internal/string/misc.ts';
import {queryFixture} from './.fixtures/query.fixture';

const {parameters, query, variations} = queryFixture;

test('fromQuery', () => {
	expect(fromQuery(`${query.simple}&${query.ignored}`)).toEqual(parameters.simple);

	expect(fromQuery(`${query.complex.basic}&${query.ignored}`)).toEqual(parameters.complex);

	expect(fromQuery(`${query.complex.basic}&${query.ignored}`)).toEqual(
		fromQuery(`${query.complex.bracketed}&${query.ignored}`),
	);

	expect(fromQuery(`${query.date}&${query.ignored}`)).toEqual(parameters.date);

	expect(fromQuery(`${query.objects}&${query.ignored}`)).toEqual({});

	expect(fromQuery(123 as never)).toEqual({});
	expect(fromQuery('')).toEqual({});
	expect(fromQuery('?')).toEqual({});
	expect(fromQuery('[]=1')).toEqual({});
});

test('fromQuery: arrays', () => {
	expect(fromQuery('a=x')).toEqual({a: 'x'});
	expect(fromQuery('a[]=x')).toEqual({a: ['x']});
	expect(fromQuery('a=x&a=y')).toEqual({a: ['x', 'y']});
	expect(fromQuery('a=1&b=2&a=3')).toEqual({a: [1, 3], b: 2});
	expect(fromQuery('a[]=x&a=y')).toEqual({a: ['x', 'y']});
	expect(fromQuery('a=y&a[]=x')).toEqual({a: ['y', 'x']});
	expect(fromQuery('a[b][]=1')).toEqual({a: {b: [1]}});
});

test('fromQuery: variations', () => {
	expect(fromQuery(variations)).toStrictEqual(parameters.variations.coerced);
	expect(fromQuery(variations, {})).toStrictEqual(parameters.variations.coerced);
	expect(fromQuery(variations, {coercion: true})).toStrictEqual(parameters.variations.coerced);
	expect(fromQuery(variations, 'blah' as never)).toStrictEqual(parameters.variations.coerced);

	expect(fromQuery(variations, {coercion: false})).toStrictEqual(parameters.variations.strings);

	expect(({} as Record<string, unknown>).bad).toBeUndefined();
});

test('toQuery', () => {
	expect(toQuery(parameters.simple)).toBe(query.simple);
	expect(toQuery(parameters.complex)).toBe(query.complex.basic);
	expect(toQuery(parameters.date)).toBe(query.date);
	expect(toQuery(parameters.objects)).toBe(query.objects);

	expect(toQuery(123 as never)).toBe('');
});

test('toQuery: nested arrays', () => {
	const nested = {a: [1, [2, 3], {b: 1, c: [{d: 'x'}]}]};

	expect(toQuery(nested)).toBe('a.0=1&a.1.0=2&a.1.1=3&a.2.b=1&a.2.c.0.d=x');
	expect(fromQuery(toQuery(nested))).toEqual(nested);
});

test('tryEncode', () => {
	expect(tryEncode('Hello World')).toBe('Hello%20World');
	expect(tryEncode('😄')).toBe('%F0%9F%98%84');

	// Lone surrogates can't be encoded
	expect(tryEncode('\uD83D')).toBe('\uD83D');
});
