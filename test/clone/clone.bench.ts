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
	value: unknown;
};

const BATCH = 1_000;

const cases: Case[] = [
	{label: 'undefined', value: undefined},
	{label: 'null', value: null},
	{label: 'true', value: true},
	{label: 'false', value: false},
	{label: 'number', value: 123},
	{label: 'bigint', value: 123n},
	{label: 'string', value: 'hello, world'},
	{label: 'symbol', value: Symbol('symbol')},
	{label: 'date', value: new Date()},
	{label: 'empty object', value: {}},
	{label: 'object (3 keys)', value: {a: 1, b: 2, c: 3}},
	{label: 'empty array', value: []},
	{label: 'array (3 items)', value: [1, 2, 3]},
	{label: 'function', value: () => {}},
	{
		label: 'map',
		value: new Map([
			['foo', 'bar'],
			['baz', 'qux'],
		]),
	},
	{label: 'set', value: new Set(['one', 'two', 'three'])},
	{label: 'class instance', value: new Test()},
	{label: 'class instance (3 fields)', value: new TestFields(1, 'fields', ['a', 'b'])},
	{label: 'class instance (handler)', value: new TestHandled(1, 'handled')},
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
		const {value} = item;

		const old = bench('old', () => {
			for (let index = 0; index < BATCH; index += 1) {
				sink = oldClone(value);
			}
		});

		const current = bench('new', () => {
			for (let index = 0; index < BATCH; index += 1) {
				sink = newClone(value);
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
		const {value} = item;

		const old = bench('old', () => {
			for (let index = 0; index < BATCH; index += 1) {
				sink = oldCloner.clone(value);
			}
		});

		const current = bench('new', () => {
			for (let index = 0; index < BATCH; index += 1) {
				sink = newCloner.clone(value);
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
