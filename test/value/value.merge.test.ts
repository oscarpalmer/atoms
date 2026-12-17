import {expect, test} from 'vite-plus/test';
import {
	assign,
	initializeAssigner,
	initializeMerger,
	merge,
	type PlainObject,
	type NestedPartial,
} from '../../src';
import type {TestValueMergeable} from '../.fixtures/value.fixture';

test('assign', () => {
	expect(assign.initialize).toBe(initializeAssigner);

	const first = {a: 1, b: {c: 2}};

	let assigned: PlainObject = assign(first, [
		{
			b: {
				d: 3,
			},
		},
	]);

	expect(assigned).toEqual({
		a: 1,
		b: {
			c: 2,
			d: 3,
		},
	});

	expect(assigned).toBe(first);

	const assigner = initializeAssigner();

	assigned = assigner.assign(first, [
		{
			b: {
				e: 4,
			},
		},
	]);

	expect(assigned).toEqual({
		a: 1,
		b: {
			c: 2,
			d: 3,
			e: 4,
		},
	});

	expect(assigned).toBe(first);

	assigned = assigner.assign(assigned, []);

	expect(assigned).toEqual({
		a: 1,
		b: {
			c: 2,
			d: 3,
			e: 4,
		},
	});

	expect(assigned).toBe(first);

	const empty = {};

	assigned = assign(empty, [{a: 123, b: 'hello', c: true}]);

	expect(empty).toEqual({a: 123, b: 'hello', c: true});
	expect(assigned).toBe(empty);

	// Options apply to empty targets, too
	expect(assign({}, [{a: null, b: 1}], {skipNullableAny: true})).toEqual({b: 1});
});

test('assign: single', () => {
	const first = {a: 1, b: {c: 2}};

	// Same as assigning from a list with one value
	const assigned = assign(first, {b: {d: 3}});

	expect(assigned).toEqual({a: 1, b: {c: 2, d: 3}});
	expect(assigned).toBe(first);

	expect(initializeAssigner().assign(first, {e: 4})).toEqual({a: 1, b: {c: 2, d: 3}, e: 4});

	// Same as `Object.assign` for empty targets
	const empty = {};
	const source = {a: 123, b: {c: true}};

	expect(assign(empty, source)).toBe(empty);
	expect(empty).toEqual(Object.assign({}, source));
	expect((empty as PlainObject).b).toBe(source.b);

	expect(assign({}, {a: null, b: 1}, {skipNullableAny: true})).toEqual({b: 1});

	// Invalid values are ignored
	expect(assign({a: 1}, 'blah' as never)).toEqual({a: 1});
	expect(assign({a: 1}, null as never)).toEqual({a: 1});
});

test('merge', () => {
	expect(merge.initialize).toBe(initializeMerger);

	const first: NestedPartial<TestValueMergeable> = {
		age: 99,
		cars: ['Alfa Romeo Spider', 'Lamborghini Miura'],
		hobbies: ['Gaming', 'Reading'],
		name: {
			first: 'Oscar',
		},
		profession: 'Developer?',
	};

	const second: NestedPartial<TestValueMergeable> = {
		cars: undefined,
		name: {
			last: 'Palmér',
		},
	};

	const third: NestedPartial<TestValueMergeable> = {
		cars: ['Toyota 2000GT'],
	};

	const fourth: NestedPartial<TestValueMergeable> = {
		cars: ['Ferrari 250 GT California'],
		hobbies: ['Wrestling'],
	};

	const merger = initializeMerger({
		replaceableObjects: 'cars',
	});

	const merged = merger.merge([first, second, third, fourth]);

	expect(merged).toEqual({
		age: 99,
		cars: ['Ferrari 250 GT California'],
		hobbies: ['Wrestling', 'Reading'],
		name: {
			first: 'Oscar',
			last: 'Palmér',
		},
		profession: 'Developer?',
	});

	expect(merge([])).toEqual({});
	expect(merge([{hello: 'world'}])).toEqual({hello: 'world'});

	expect(
		merge(
			[
				{hello: {w: 'w'}},
				{hello: {o: 'o'}},
				{hello: {r: 'r'}},
				{hello: {l: 'l'}},
				{hello: {d: 'd'}},
				{hello: null},
			],
			{
				skipNullableAny: false, // default
			},
		),
	).toEqual({
		hello: null,
	});

	expect(
		merge(
			[
				{hello: {w: 'w'}},
				{hello: {o: 'o'}},
				{hello: {r: 'r'}},
				{hello: {l: 'l'}},
				{hello: {d: 'd'}},
				{hello: null},
			],
			{
				skipNullableAny: true,
			},
		),
	).toEqual({
		hello: {
			w: 'w',
			o: 'o',
			r: 'r',
			l: 'l',
			d: 'd',
		},
	});

	expect(
		merge(
			[
				[1, 2, 3, 4, 5],
				[null, null, 99],
			],
			{
				skipNullableInArrays: true,
			},
		),
	).toEqual([1, 2, 99, 4, 5]);

	const replaceableFirst = {
		a: {
			b: {
				c: {
					d: [1, 2, 3],
					d2: ['x', 'y', 'z'],
				},
				c9x: {msg: '!', value: 99},
			},
			b2: ['a', 'b', 'c'],
			bx: {value: '?'},
		},
	};

	const replaceableSecond = {
		a: {
			b: {
				c: {
					d: [4, 5, 6],
					d2: ['å', 'ä', 'ö'],
				},
				c9x: {msg: '!!!'},
			},
			b2: ['d', 'e', 'f'],
		},
	};

	const replaceableMerged = merge([replaceableFirst, replaceableSecond], {
		replaceableObjects: [/c9x/, /\w\d$/],
	});

	expect(replaceableMerged).toEqual({
		a: {
			b: {
				c: {
					d: [4, 5, 6],
					d2: ['å', 'ä', 'ö'],
				},
				c9x: {msg: '!!!'},
			},
			b2: ['d', 'e', 'f'],
			bx: {value: '?'},
		},
	});

	const array = [1, 2, 3];
	const obj = {a: 1, b: {c: 2}};

	const copiedArray = merge([array]);
	const copiedObject = merge([obj]);

	expect(copiedArray).toEqual(array);
	expect(copiedArray).not.toBe(array);

	expect(copiedObject).toEqual(obj);
	expect(copiedObject).not.toBe(obj);

	expect(merge('blah' as never)).toEqual({});
	expect(merge(['blah' as never])).toEqual({});
});

test('merge: assign', () => {
	const first = {a: 1, b: {c: 2}};
	const second = {b: {d: 3}};

	const merged = merge([first, second], {
		assignValues: true,
	});

	expect(merged).toEqual({
		a: 1,
		b: {
			c: 2,
			d: 3,
		},
	});

	expect(merged).toBe(first);
});

test('merge: symbol keys', () => {
	const symbol = Symbol('key');
	const hidden = Symbol('hidden');

	const source = Object.defineProperty({a: 1, [symbol]: 2}, hidden, {
		enumerable: false,
		value: 3,
	}) as PlainObject;

	const values: PlainObject[] = [
		assign({}, [source]),
		assign({b: 2}, [source]),
		merge([{}, source]),
	];

	// Same as `Object.assign`: enumerable symbols are copied, non-enumerable ones are not
	for (const value of values) {
		expect(value[symbol]).toBe(2);
		expect(Object.hasOwn(value, hidden)).toBe(false);
	}

	expect(Object.getOwnPropertySymbols(assign({}, [source]))).toEqual(
		Object.getOwnPropertySymbols(Object.assign({}, source)),
	);

	// Values for symbol keys are merged, and can be replaced by using `String(symbol)` in paths
	expect(merge([{[symbol]: {a: 1}}, {[symbol]: {b: 2}}])[symbol]).toEqual({a: 1, b: 2});

	expect(
		merge([{[symbol]: {a: 1}}, {[symbol]: {b: 2}}], {replaceableObjects: 'Symbol(key)'})[symbol],
	).toEqual({b: 2});

	expect(
		merge([{[symbol]: {nested: {a: 1}}}, {[symbol]: {nested: {b: 2}}}], {
			replaceableObjects: 'Symbol(key).nested',
		})[symbol],
	).toEqual({nested: {b: 2}});
});

test('merge: unsafe keys', () => {
	const unsafe = () =>
		JSON.parse(
			'{"__proto__": {"polluted": true}, "constructor": 1, "prototype": {"a": 1}}',
		) as PlainObject;

	const values: PlainObject[] = [
		merge([{}, unsafe()]),
		merge([{nested: {}}, {nested: unsafe()}]).nested as PlainObject,
		assign({}, [unsafe()]),
		assign({b: 2}, [unsafe()]),
	];

	for (const value of values) {
		expect(Object.getPrototypeOf(value)).toBe(Object.prototype);
		expect(Object.hasOwn(value, '__proto__')).toBe(false);
		expect(value.polluted).toBeUndefined();

		// Only `__proto__` is unsafe to assign; `constructor` and `prototype` are regular keys
		expect(value.constructor).toBe(1);
		expect(value.prototype).toEqual({a: 1});
	}

	expect(({} as PlainObject).polluted).toBeUndefined();
});
