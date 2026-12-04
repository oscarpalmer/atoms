import {expect, test} from 'vite-plus/test';
import {fuzzy, fuzzyMatch, isFuzzy} from '../../src';
import {arrayFixture} from '../.fixtures/array.fixture';
import {isFixture} from '../.fixtures/is.fixture';

const {complex, people} = arrayFixture;

const airs = ['Chair', 'Flair'];

const greek = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon'];

const sortedComplex = [people.alice, people.aliceAgain, people.bob, people.charlie, people.david];

const sortedGreek = ['Alpha', 'Beta', 'Delta', 'Epsilon', 'Gamma'];

test('boundaries', () => {
	const first = ['toMap', 'bitmap-map'];

	expect(fuzzy(['toMap', 'bitmap-map']).search('map')).toEqual({
		all: first,
		exact: [],
		included: first,
		similar: [],
	});

	const second = ['getMessage'];

	expect(fuzzy(['getMessage', 'XMLParser']).search('gm')).toEqual({
		all: second,
		exact: [],
		included: [],
		similar: second,
	});

	const third = ['İstanbulMap'];

	expect(fuzzy(third).search('istanbul')).toEqual({
		all: third,
		exact: [],
		included: [],
		similar: third,
	});
});

test('compare', () => {
	const first = ['Flair', 'Chair'];

	expect(
		fuzzy(airs, {
			compare: (first: string, second: string) => second.localeCompare(first),
		}).search('a'),
	).toEqual({
		all: first,
		exact: [],
		included: first,
		similar: [],
	});

	const second = ['Chair', 'Flair'];

	expect(
		fuzzy(airs, {
			compare: 123 as never,
		}).search('a'),
	).toEqual({
		all: second,
		exact: [],
		included: second,
		similar: [],
	});
});

test('complex', () => {
	const fuzzyItems = fuzzy(complex, item => item.name);

	expect(fuzzyItems.items).toEqual(complex);
	expect(fuzzyItems.strings).toEqual(complex.map(item => item.name));

	expect(fuzzyItems.search('')).toEqual(fuzzy(complex, 'name').search(''));

	expect(fuzzyItems.search('')).toEqual(
		fuzzy(complex, {
			key: 'name',
		}).search(''),
	);

	const keyed = fuzzy(complex, {
		key: 'name',
	});

	const handled = fuzzy(complex, {
		handler: item => item.name,
	});

	expect(keyed.search('a')).toEqual(handled.search('a'));

	expect(fuzzyItems.search(123 as never)).toEqual({
		all: sortedComplex,
		exact: sortedComplex,
		included: [],
		similar: [],
	});

	expect(fuzzyItems.search('')).toEqual({
		all: sortedComplex,
		exact: sortedComplex,
		included: [],
		similar: [],
	});

	expect(fuzzyItems.search('   ')).toEqual({
		all: sortedComplex,
		exact: sortedComplex,
		included: [],
		similar: [],
	});

	expect(fuzzyItems.search('', 1)).toEqual({
		all: [complex[0]],
		exact: [complex[0]],
		included: [],
		similar: [],
	});

	expect(fuzzyItems.search('', 'blah' as never)).toEqual({
		all: sortedComplex,
		exact: sortedComplex,
		included: [],
		similar: [],
	});

	expect(
		fuzzyItems.search('', {
			limit: 1,
		}),
	).toEqual({
		all: [complex[0]],
		exact: [complex[0]],
		included: [],
		similar: [],
	});

	expect(
		fuzzyItems.search('', {
			limit: 'blah' as never,
		}),
	).toEqual({
		all: sortedComplex,
		exact: sortedComplex,
		included: [],
		similar: [],
	});

	expect(fuzzyItems.search('al')).toEqual({
		all: [people.alice, people.aliceAgain, people.charlie],
		exact: [],
		included: [people.alice, people.aliceAgain],
		similar: [people.charlie],
	});

	expect(
		fuzzyItems.search('al', {
			tolerance: 0,
		}),
	).toEqual({
		all: [people.alice, people.aliceAgain, people.charlie],
		exact: [],
		included: [people.alice, people.aliceAgain],
		similar: [people.charlie],
	});
});

test('errors', () => {
	expect(() => fuzzy([''], true as never)).toThrow(TypeError);
	expect(() => fuzzy(123 as never)).toThrow(TypeError);

	const searcher = fuzzy(greek);

	expect(() => {
		searcher.items = 'blah' as never;
	}).toThrow(TypeError);

	expect(searcher.items).toEqual(greek);
});

test('exact', () => {
	const exact = ['Beta', 'BETA'];

	expect(fuzzy([...greek, 'BETA']).search('beta')).toEqual({
		exact,
		all: exact,
		included: [],
		similar: [],
	});
});

test('greek', () => {
	const searcher = fuzzy(greek);

	const first = ['Alpha', 'Gamma', 'Beta', 'Delta'];

	expect(searcher.search('a')).toEqual({
		all: first,
		exact: [],
		included: first,
		similar: [],
	});

	const second = ['Alpha', 'Gamma'];

	expect(searcher.search('a', 2)).toEqual({
		all: second,
		exact: [],
		included: second,
		similar: [],
	});

	const third = ['Alpha', 'Gamma'];

	expect(searcher.search('aa')).toEqual({
		all: third,
		exact: [],
		included: [],
		similar: third,
	});

	const fourth = ['Beta', 'Delta'];

	expect(searcher.search('ea')).toEqual({
		all: fourth,
		exact: [],
		included: [],
		similar: fourth,
	});
});

test('greetings', () => {
	const similar = ['Hello', 'Helllllo'];
	const searcher = fuzzy(similar);

	expect(
		searcher.search('eo', {
			limit: 10,
		}),
	).toEqual({
		all: similar,
		exact: [],
		included: [],
		similar: similar,
	});

	const hello = ['Hello'];

	expect(
		searcher.search('eo', {
			limit: 1,
		}),
	).toEqual({
		all: hello,
		exact: [],
		included: [],
		similar: hello,
	});

	expect(
		searcher.search('eo', {
			tolerance: 0,
		}),
	).toEqual({
		all: hello,
		exact: [],
		included: [],
		similar: hello,
	});

	expect(
		searcher.search('eo', {
			tolerance: 2,
		}),
	).toEqual({
		all: hello,
		exact: [],
		included: [],
		similar: hello,
	});

	const greetings = ['Hiya', 'Howdy'];

	searcher.items = greetings;

	expect(searcher.items).toEqual(greetings);
	expect(searcher.strings).toEqual(greetings);

	expect(searcher.search('eo')).toEqual({
		all: [],
		exact: [],
		included: [],
		similar: [],
	});

	const howdy = ['Howdy'];

	expect(searcher.search('w')).toEqual({
		all: howdy,
		exact: [],
		included: howdy,
		similar: [],
	});
});

test('isFuzzy', () => {
	expect(isFuzzy).toBe(fuzzy.is);

	const {length, values} = isFixture;

	for (let index = 0; index < length; index += 1) {
		expect(isFuzzy(values[index])).toBe(false);
	}

	expect(isFuzzy(fuzzy(greek))).toBe(true);
});

test('keys', () => {
	const keyed = [{1: 'One'}];

	expect(fuzzy(keyed, 1).search('One')).toEqual({
		all: keyed,
		exact: keyed,
		included: [],
		similar: [],
	});

	const key = Symbol('key');
	const symbold = [{[key]: 'Symbol'}];

	expect(fuzzy(symbold, key).search('Symbol')).toEqual({
		all: symbold,
		exact: symbold,
		included: [],
		similar: [],
	});
});

test('fuzzyMatch', () => {
	expect(fuzzy.match).toBe(fuzzyMatch);

	const aResults = [true, true, true, true, false];
	const aaResults = [true, false, true, false, false];
	const eaResults = [false, true, false, true, false];

	for (let index = 0; index < greek.length; index += 1) {
		const item = greek[index];

		expect(fuzzyMatch(item, 'a')).toBe(aResults[index]);
		expect(fuzzyMatch(item, 'aa')).toBe(aaResults[index]);
		expect(fuzzyMatch(item, 'ea')).toBe(eaResults[index]);
	}

	expect(fuzzyMatch(123 as never, 'a')).toBe(false);
	expect(fuzzyMatch('a', 123 as never)).toBe(false);

	// Typos
	expect(fuzzyMatch('apple', 'appel')).toBe(true);
	expect(fuzzyMatch('banana', 'bananq')).toBe(true);
	expect(fuzzyMatch('banana', 'bannana')).toBe(true);
	expect(fuzzyMatch('apple', 'apx')).toBe(false);
	expect(fuzzyMatch('apple', 'apxxe')).toBe(false);
});

test('options', () => {
	const searcher = fuzzy(greek);

	const first = sortedGreek.slice(0, 2);

	expect(
		searcher.search('', {
			limit: 2,
		}),
	).toEqual({
		all: first,
		exact: first,
		included: [],
		similar: [],
	});

	expect(
		searcher.search('', {
			limit: 100,
		}),
	).toEqual({
		all: sortedGreek,
		exact: sortedGreek,
		included: [],
		similar: [],
	});

	expect(
		searcher.search('', {
			limit: -1,
		}),
	).toEqual({
		all: sortedGreek,
		exact: sortedGreek,
		included: [],
		similar: [],
	});

	expect(
		searcher.search('', {
			limit: Number.NaN,
		}),
	).toEqual({
		all: sortedGreek,
		exact: sortedGreek,
		included: [],
		similar: [],
	});

	expect(
		searcher.search('', {
			limit: 'blah' as never,
		}),
	).toEqual({
		all: sortedGreek,
		exact: sortedGreek,
		included: [],
		similar: [],
	});

	const beta = ['Beta'];
	const betaDelta = ['Beta', 'Delta'];

	expect(searcher.search('ea')).toEqual({
		all: betaDelta,
		exact: [],
		included: [],
		similar: betaDelta,
	});

	expect(
		searcher.search('ea', {
			tolerance: 0,
		}),
	).toEqual({
		all: beta,
		exact: [],
		included: [],
		similar: beta,
	});

	expect(
		searcher.search('ea', {
			tolerance: 1,
		}),
	).toEqual({
		all: betaDelta,
		exact: [],
		included: [],
		similar: betaDelta,
	});

	expect(
		searcher.search('ea', {
			tolerance: 100,
		}),
	).toEqual({
		all: betaDelta,
		exact: [],
		included: [],
		similar: betaDelta,
	});

	expect(
		searcher.search('ea', {
			tolerance: -1,
		}),
	).toEqual({
		all: beta,
		exact: [],
		included: [],
		similar: beta,
	});

	expect(
		searcher.search('ea', {
			tolerance: Number.NaN,
		}),
	).toEqual({
		all: betaDelta,
		exact: [],
		included: [],
		similar: betaDelta,
	});

	expect(
		searcher.search('ea', {
			tolerance: 'blah' as never,
		}),
	).toEqual({
		all: betaDelta,
		exact: [],
		included: [],
		similar: betaDelta,
	});
});

test('result', () => {
	const items = ['Aba', 'Ba', 'Bea', 'Beta', 'Berta'];

	const exaxt = ['Ba'];
	const included = ['Aba'];
	const similar = ['Bea', 'Beta', 'Berta'];

	expect(fuzzy(items).search('ba')).toEqual({
		all: [...exaxt, ...included, ...similar],
		exact: exaxt,
		included: included,
		similar: similar,
	});
});

test('scoring', () => {
	const first = ['abcxabbc'];

	expect(fuzzy(first).search('ac')).toEqual({
		all: first,
		exact: [],
		included: [],
		similar: first,
	});

	expect(fuzzy(airs).search('Airplane')).toEqual({
		all: [],
		exact: [],
		included: [],
		similar: [],
	});
});

test('typos', () => {
	const searcher = fuzzy(['apple', 'banana', 'cherry']);

	const apple = ['apple'];
	const banana = ['banana'];

	// Swapped characters
	expect(searcher.search('appel')).toEqual({
		all: apple,
		exact: [],
		included: [],
		similar: apple,
	});

	// Wrong character
	expect(searcher.search('bananq')).toEqual({
		all: banana,
		exact: [],
		included: [],
		similar: banana,
	});

	// Extra character
	expect(searcher.search('bannana')).toEqual({
		all: banana,
		exact: [],
		included: [],
		similar: banana,
	});

	// Too many typos
	expect(searcher.search('apxxe').all).toEqual([]);

	// Needles shorter than four characters allow no typos
	expect(searcher.search('apx').all).toEqual([]);

	// Unaffected by tolerance
	expect(searcher.search('appel', {tolerance: 0}).all).toEqual(apple);

	// Ordered after in-order matches, even when they are closer
	const ordered = ['axpxpxexl', 'apple'];

	expect(fuzzy(['apple', 'axpxpxexl']).search('appel')).toEqual({
		all: ordered,
		exact: [],
		included: [],
		similar: ordered,
	});

	expect(fuzzy(['apple', 'axpxpxexl']).search('appel', 1)).toEqual({
		all: ['axpxpxexl'],
		exact: [],
		included: [],
		similar: ['axpxpxexl'],
	});

	// Ordered by fewest typos, then alphabetically
	expect(fuzzy(['strawbaary', 'strawberry', 'raspberry']).search('strawbrery').similar).toEqual([
		'strawberry',
		'strawbaary',
	]);

	expect(fuzzy(['bananz', 'banana']).search('bananq').similar).toEqual(['banana', 'bananz']);
});
