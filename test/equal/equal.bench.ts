// @vitest-environment node

import {describe, test} from 'vite-plus/test';
import * as OldAtoms from '../../dist/atoms.full.mjs';
import {equal, initializeEqualizer, registerEqualizer} from '../../dist/atoms.bench.mjs';

class Test {}

class TestHandled {
	constructor(
		readonly id: number,
		readonly name: string,
	) {}
}

type Case = {
	firsts: unknown[];
	label: string;
	seconds: unknown[];
};

const BATCH = 1_000;

// Each case cycles through a pool of pairs, so inputs change on every call, and the engine cannot
// hoist a comparison with unchanging inputs out of the loop _(a power of two, so a mask picks the pair)_
const POOL = 16;
const POOL_MASK = POOL - 1;

/**
 * Create a case with two separate, but equal, values _(so the comparison cannot exit early on identity)_
 */
function same(label: string, create: (index: number) => unknown): Case {
	return {
		label,
		firsts: Array.from({length: POOL}, (_, index) => create(index)),
		seconds: Array.from({length: POOL}, (_, index) => create(index)),
	};
}

function different(
	label: string,
	first: (index: number) => unknown,
	second: (index: number) => unknown,
): Case {
	return {
		label,
		firsts: Array.from({length: POOL}, (_, index) => first(index)),
		seconds: Array.from({length: POOL}, (_, index) => second(index)),
	};
}

const large = (last: number) =>
	Array.from({length: 200}, (_, index) => (index === 199 ? last : index));

const cases: Case[] = [
	same('number', index => 123 + index),
	different(
		'number (different)',
		index => 123 + index,
		index => 456 + index,
	),
	// Built at runtime, so equal strings are separate strings with the same contents
	same('string', index => `hello, ${index}`),
	different(
		'string (different)',
		index => `hello, ${index}`,
		index => `goodbye, ${index}`,
	),
	different(
		'null vs undefined',
		() => null,
		() => undefined,
	),
	different(
		'number vs string',
		index => 123 + index,
		index => String(123 + index),
	),
	same('date', () => new Date(2026, 11, 11)),
	same('regular expression', () => /hello/gi),
	same('typed array', () => new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8])),
	same('empty object', () => ({})),
	same('object (3 keys)', () => ({a: 1, b: 2, c: 3})),
	different(
		'object (3 keys, last differs)',
		() => ({a: 1, b: 2, c: 3}),
		() => ({a: 1, b: 2, c: 4}),
	),
	different(
		'object (different key counts)',
		() => ({a: 1, b: 2, c: 3}),
		() => ({a: 1, b: 2}),
	),
	same('object (20 keys)', () =>
		Object.fromEntries(Array.from({length: 20}, (_, index) => [`key${index}`, index])),
	),
	same('object (nested)', () => ({a: {b: {c: {d: [1, 2, 3]}}}, e: {f: 'g'}})),
	same('empty array', () => []),
	same('array (3 items)', () => [1, 2, 3]),
	same('array (200 items)', () => large(199)),
	different(
		'array (200 items, last differs)',
		() => large(199),
		() => large(-1),
	),
	same('array of objects', () => [{id: 1}, {id: 2}, {id: 3}]),
	same(
		'map',
		() =>
			new Map([
				['foo', {value: 1}],
				['bar', {value: 2}],
			]),
	),
	same('set (primitives)', () => new Set(['one', 'two', 'three'])),
	same('set (objects)', () => new Set([{id: 1}, {id: 2}, {id: 3}])),
	different(
		'function (different)',
		() => () => {},
		() => () => {},
	),
	different(
		'class instance (different)',
		() => new Test(),
		() => new Test(),
	),
	same('class instance (handler)', index => new TestHandled(index, 'handled')),
];

const gc = (globalThis as {gc?: () => void}).gc;

if (gc == null) {
	console.warn('`gc` is unavailable; run with `--execArgv=--expose-gc` (`npm run bench`)');
}

const RUN_OPTIONS = {
	setup: () => gc?.(),
	time: 500,
	warmupTime: 200,
};

// Vitest reads imported bindings through getters on every access, so read them once
const oldEqual = OldAtoms.equal;
const newEqual = equal;

const oldEqualizer = OldAtoms.initializeEqualizer({});
const newEqualizer = initializeEqualizer({});

const handler = (first: TestHandled, second: TestHandled) => first.id === second.id;

OldAtoms.registerEqualizer(TestHandled, handler);
registerEqualizer(TestHandled, handler);

// Old and new should always agree, so warn about any case where they do not
for (const {firsts, label, seconds} of cases) {
	for (let index = 0; index < POOL; index += 1) {
		if (oldEqual(firsts[index], seconds[index]) !== newEqual(firsts[index], seconds[index])) {
			console.warn(`Old and new disagree for '${label}'`);

			break;
		}
	}
}

// Written to on every call, so the engine cannot skip the work
let sink: unknown;

function getIndex(item: Case): number {
	return cases.indexOf(item);
}

describe('equal', () => {
	test.for(cases)('$label', async (item, {bench}) => {
		const {firsts, seconds} = item;

		const old = bench('old', () => {
			for (let index = 0; index < BATCH; index += 1) {
				const pair = index & POOL_MASK;

				sink = oldEqual(firsts[pair], seconds[pair]);
			}
		});

		const current = bench('new', () => {
			for (let index = 0; index < BATCH; index += 1) {
				const pair = index & POOL_MASK;

				sink = newEqual(firsts[pair], seconds[pair]);
			}
		});

		// Alternate order per case, to even out any remaining order bias
		if (getIndex(item) % 2 === 0) {
			await bench.compare(old, current, RUN_OPTIONS);
		} else {
			await bench.compare(current, old, RUN_OPTIONS);
		}
	});
});

describe('equalizer', () => {
	test.for(cases)('$label', async (item, {bench}) => {
		const {firsts, seconds} = item;

		const old = bench('old', () => {
			for (let index = 0; index < BATCH; index += 1) {
				const pair = index & POOL_MASK;

				sink = oldEqualizer.compare(firsts[pair], seconds[pair]);
			}
		});

		const current = bench('new', () => {
			for (let index = 0; index < BATCH; index += 1) {
				const pair = index & POOL_MASK;

				sink = newEqualizer.compare(firsts[pair], seconds[pair]);
			}
		});

		if (getIndex(item) % 2 === 0) {
			await bench.compare(old, current, RUN_OPTIONS);
		} else {
			await bench.compare(current, old, RUN_OPTIONS);
		}
	});
});

export {sink};
