// @vitest-environment node

import {describe, test} from 'vite-plus/test';
import * as OldAtoms from '../../dist/atoms.full.mjs';
import {clone, initializeCloner, registerCloner} from '../../dist/atoms.bench.mjs';

class Test {}

class TestFields {
	constructor(
		readonly id: number,
		readonly name: string,
		readonly tags: string[],
	) {}
}

class TestHandled {
	constructor(
		readonly id: number,
		readonly name: string,
	) {}

	clone(): TestHandled {
		return new TestHandled(this.id, this.name);
	}
}

type Case = {
	label: string;
	values: unknown[];
};

const BATCH = 1_000;

// Each case cycles through a pool of values, so inputs change on every call, and the engine cannot
// hoist a call with unchanging inputs out of the loop _(a power of two, so a mask picks the value)_
const POOL = 16;
const POOL_MASK = POOL - 1;

function pooled(label: string, create: (index: number) => unknown): Case {
	return {
		label,
		values: Array.from({length: POOL}, (_, index) => create(index)),
	};
}

const cases: Case[] = [
	pooled('undefined', () => undefined),
	pooled('null', () => null),
	pooled('true', () => true),
	pooled('false', () => false),
	pooled('number', index => 123 + index),
	pooled('bigint', index => 123n + BigInt(index)),
	// Built at runtime, so each value is a separate string
	pooled('string', index => `hello, ${index}`),
	pooled('symbol', index => Symbol(`symbol ${index}`)),
	pooled('date', index => new Date(2026, 11, index + 1)),
	pooled('empty object', () => ({})),
	pooled('object (3 keys)', index => ({a: index, b: 2, c: 3})),
	pooled('empty array', () => []),
	pooled('array (3 items)', index => [index, 2, 3]),
	pooled('function', () => () => {}),
	pooled(
		'map',
		index =>
			new Map([
				['foo', `bar ${index}`],
				['baz', 'qux'],
			]),
	),
	pooled('set', index => new Set([`one ${index}`, 'two', 'three'])),
	pooled('class instance', () => new Test()),
	pooled('class instance (3 fields)', index => new TestFields(index, 'fields', ['a', 'b'])),
	pooled('class instance (handler)', index => new TestHandled(index, 'handled')),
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
const oldClone = OldAtoms.clone;
const newClone = clone;

const oldCloner = OldAtoms.initializeCloner({});
const newCloner = initializeCloner({});

OldAtoms.registerCloner(TestHandled);
registerCloner(TestHandled);

// Written to on every call, so the engine cannot skip the work
let sink: unknown;

function getIndex(item: Case): number {
	return cases.indexOf(item);
}

describe('clone', () => {
	test.for(cases)('$label', async (item, {bench}) => {
		const {values} = item;

		const old = bench('old', () => {
			for (let index = 0; index < BATCH; index += 1) {
				sink = oldClone(values[index & POOL_MASK]);
			}
		});

		const current = bench('new', () => {
			for (let index = 0; index < BATCH; index += 1) {
				sink = newClone(values[index & POOL_MASK]);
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

describe('cloner', () => {
	test.for(cases)('$label', async (item, {bench}) => {
		const {values} = item;

		const old = bench('old', () => {
			for (let index = 0; index < BATCH; index += 1) {
				sink = oldCloner.clone(values[index & POOL_MASK]);
			}
		});

		const current = bench('new', () => {
			for (let index = 0; index < BATCH; index += 1) {
				sink = newCloner.clone(values[index & POOL_MASK]);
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
