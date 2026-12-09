import {expect, test} from 'vite-plus/test';
import {dedent, getString, getUuid, join, parse, trim, truncate, words} from '../../src';
import {
	TestStringItemWithToString,
	TestStringItemWithoutToString,
	stringFixture,
} from '../.fixtures/string.fixture';

test('dedent', () => {
	for (let index = 0; index < stringFixture.indentations.cases.length; index += 1) {
		expect(dedent(stringFixture.indentations.cases[index])).toBe(
			stringFixture.indentations.results[index],
		);
	}

	expect(dedent`	<div>
		<p>Hello, ${123}!</p>
</div>				`).toBe(`<div>
	<p>Hello, 123!</p>
</div>`);

	expect(dedent(123 as never)).toBe('');
	expect(dedent('\n   \n\t\n')).toBe('');
});

test('getString', () => {
	expect(getString(undefined)).toBe('');
	expect(getString(null)).toBe('');
	expect(getString('')).toBe('');
	expect(getString('test')).toBe('test');
	expect(getString(0)).toBe('0');
	expect(getString(1)).toBe('1');
	expect(getString(true)).toBe('true');
	expect(getString(false)).toBe('false');
	expect(getString({})).toBe('{}');
	expect(getString([])).toBe('');
	expect(getString([1, 2, 3])).toBe('1,2,3');
	expect(getString(() => {})).toBe('');
	expect(getString(() => 'test')).toBe('test');
	expect(getString(new TestStringItemWithoutToString('test'))).toBe('{"value":"test"}');
	expect(getString(new TestStringItemWithToString('test'))).toBe('test');

	const obj = {};

	obj.valueOf = undefined as never;

	expect(getString(obj)).toBe('{}');
});

test(
	'getUuid',
	() =>
		new Promise<void>(done => {
			const defaultValues = new Set<string>();
			const htmlValues = new Set<string>();
			const ignoredValues = new Set<string>();

			const length = 100_000;

			let index = 0;

			for (; index < length; index += 1) {
				defaultValues.add(getUuid());
				htmlValues.add(getUuid(true));
				ignoredValues.add(getUuid('blah' as never));
			}

			expect(defaultValues.size).toBe(length);
			expect(htmlValues.size).toBe(length);
			expect(ignoredValues.size).toBe(length);

			expect([...defaultValues].some(value => /^\d/.test(value))).toBe(true);
			expect([...htmlValues].some(value => /^\d/.test(value))).toBe(false);
			expect([...ignoredValues].some(value => /^\d/.test(value))).toBe(true);

			expect([...defaultValues].every(value => value.includes('-'))).toBe(true);
			expect([...htmlValues].every(value => value.includes('_'))).toBe(true);
			expect([...ignoredValues].every(value => value.includes('-'))).toBe(true);

			done();
		}),
	60_000,
);

test('join', () => {
	const values = [null, undefined, 'a', '   ', new TestStringItemWithToString('b'), 'c'];

	expect(join(values)).toBe('a   bc');
	expect(join(values, '.')).toBe('a.   .b.c');
	expect(join(values, 123 as never)).toBe('a   bc');

	expect(join([])).toBe('');
	expect(join(123 as never)).toBe('');
});

test('parse', () => {
	expect(parse('')).toBe(undefined);
	expect(parse('null')).toBe(null);
	expect(parse('undefined')).toBe(undefined);
	expect(parse('true')).toBe(true);
	expect(parse('false')).toBe(false);
	expect(parse('0')).toBe(0);
	expect(parse('1')).toBe(1);
	expect(parse('1.5')).toBe(1.5);
	expect(parse('[]')).toEqual([]);
	expect(parse('[1,2,3]')).toEqual([1, 2, 3]);
	expect(parse('{}')).toEqual({});
	expect(parse('{"a":1}')).toEqual({a: 1});
});

test('truncate', () => {
	const original = [
		'Hello, world!',
		'The quick brown fox jumps over the lazy dog',
		'One morning, when Gregor Samsa woke from troubled dreams, he found himself transformed in his bed into a horrible vermin.',
	];

	const expected = ['Hello, world!', 'The quick brown fox jum…', 'One morning, when Gre!!!'];

	const suffixes = [undefined, '…', '!!!'];

	const {length} = original;

	for (let index = 0; index < length; index += 1) {
		expect(truncate(original[index], 24, suffixes[index])).toBe(expected[index]);
	}

	expect(truncate('Hello, world!', -99)).toBe('');
	expect(truncate('Hello, world!', 'blah' as never)).toBe('');
	expect(truncate('Hello, world!', 5, 123 as never)).toBe('Hello');

	expect(truncate('blah', 10)).toBe('blah');
	expect(truncate('blah', 1, '…')).toBe('…');
	expect(truncate('blah', Number.NaN)).toBe('');

	// Surrogate pairs _(e.g., emoji)_ are never split in half
	expect(truncate('a😀b', 2)).toBe('a');
	expect(truncate('a😀b', 3)).toBe('a😀');
	expect(truncate('😀😀x', 4, '…')).toBe('😀…');
});

test('trim', () => {
	expect(trim('  Hello, world!  ')).toBe('Hello, world!');
	expect(trim('\n\tHello, world!\n\t')).toBe('Hello, world!');
	expect(trim(123 as never)).toBe('');
});

test('words', () => {
	const original = [
		'Hello, world!',
		'The quick brown fox jumps over the lazy dog',
		'Η γρήγορη καφέ αλεπού πηδάει πάνω από το τεμπέλικο σκυλί',
		'Быстрая коричневая лиса прыгает через ленивую собаку',
	];

	const expected = [
		['Hello', 'world'],
		['The', 'quick', 'brown', 'fox', 'jumps', 'over', 'the', 'lazy', 'dog'],
		['Η', 'γρήγορη', 'καφέ', 'αλεπού', 'πηδάει', 'πάνω', 'από', 'το', 'τεμπέλικο', 'σκυλί'],
		['Быстрая', 'коричневая', 'лиса', 'прыгает', 'через', 'ленивую', 'собаку'],
	];

	const {length} = original;

	for (let index = 0; index < length; index += 1) {
		expect(words(original[index])).toEqual(expected[index]);
	}

	expect(words('')).toEqual([]);
	expect(words(123 as never)).toEqual([]);
});
