import {expect, test} from 'vite-plus/test';
import {herald, isHeraldEvents, isHerald, isSubscription, type SubscriptionError} from '../src';

type Events = {
	bar: () => void;
	baz: () => void;
	foo: (id: number, name: string) => void;
	'hello-world': () => void;
	sig: () => void;
};

test('herald', () => {
	function onFoo(id: number, name: string): void {
		values.foo.push({id, name});
	}

	const values = {
		bar: [] as number[],
		baz: [] as number[],
		foo: [] as {id: number; name: string}[],
		'hello-world': [] as number[],
		sig: [] as number[],
	};

	const harold = herald<Events>({
		names: ['bar', 'baz', 'foo', 'hello-world', 'sig'],
	});

	expect(isHerald(harold)).toBe(true);
	expect(isHerald(harold.events)).toBe(false);

	expect(isHeraldEvents(harold.events)).toBe(true);
	expect(isHeraldEvents(harold)).toBe(false);

	expect(values).toEqual({
		bar: [],
		baz: [],
		foo: [],
		'hello-world': [],
		sig: [],
	});

	const bar = harold.subscribe('bar', () => {
		values.bar.push(1);
	});

	const baz = harold.events.baz(() => {
		values.baz.push(1);
	});

	const fooOne = harold.subscribe('foo', onFoo);
	const fooTwo = harold.subscribe('foo', onFoo);

	harold.events['hello-world'](() => {
		values['hello-world'].push(1);
	});

	const controller = new AbortController();

	const sig = harold.events.sig(() => {
		values.sig.push(1);
	}, controller.signal);

	expect(isSubscription(bar)).toBe(true);
	expect(isSubscription(baz)).toBe(true);
	expect(isSubscription(fooOne)).toBe(true);
	expect(isSubscription(fooTwo)).toBe(true);
	expect(isSubscription(sig)).toBe(true);
	expect(isSubscription(harold)).toBe(false);

	expect(fooOne).toBe(fooTwo);

	expect(values).toEqual({
		bar: [],
		baz: [],
		foo: [],
		'hello-world': [],
		sig: [],
	});

	harold.emit('bar');
	harold.emit('baz');
	harold.emit('foo', 1, 'one');
	harold.emit('hello-world');
	harold.emit('sig');

	expect(values).toEqual({
		bar: [1],
		baz: [1],
		foo: [{id: 1, name: 'one'}],
		'hello-world': [1],
		sig: [1],
	});

	bar.unsubscribe();
	controller.abort();

	harold.emit('bar');
	harold.emit('baz');
	harold.emit('foo', 2, 'two');
	harold.emit('hello-world');
	harold.emit('sig');

	expect(values).toEqual({
		bar: [1],
		baz: [1, 1],
		foo: [
			{id: 1, name: 'one'},
			{id: 2, name: 'two'},
		],
		'hello-world': [1, 1],
		sig: [1],
	});

	harold.clear();

	harold.emit('bar');
	harold.emit('baz');
	harold.emit('foo', 3, 'three');
	harold.emit('hello-world');
	harold.emit('sig');

	expect(values).toEqual({
		bar: [1],
		baz: [1, 1],
		foo: [
			{id: 1, name: 'one'},
			{id: 2, name: 'two'},
		],
		'hello-world': [1, 1],
		sig: [1],
	});

	expect(() => {
		harold.subscribe('nope' as never, (() => {}) as never);
	}).toThrow();

	expect(() => {
		herald(123 as never);
	}).toThrow();

	expect(() => {
		herald({
			names: ['hello, world!'],
			onCreate: 123 as never,
		});
	}).toThrow();

	expect(() => {
		herald({
			names: ['hello, world!'],
			onError: 123 as never,
		});
	}).toThrow();
});

test('onCreate', () => {
	const created: unknown[][] = [];
	const error = new Error('test');

	let count = 0;
	let fail = false;

	const harold = herald<Pick<Events, 'bar'>>({
		names: ['bar'],
		onCreate: (...parameters) => {
			created.push(parameters);

			if (fail) {
				throw error;
			}
		},
	});

	function onBar(): void {
		count += 1;
	}

	const subscription = harold.subscribe('bar', onBar);

	expect(created).toEqual([['bar', onBar, subscription]]);

	fail = true;

	// Not called for existing subscriptions, so they should not be affected
	expect(harold.subscribe('bar', onBar)).toBe(subscription);
	expect(created).toHaveLength(1);

	subscription.unsubscribe();

	expect(() => harold.subscribe('bar', onBar)).toThrow(error);

	expect(created).toHaveLength(2);
	expect(harold.observed('bar')).toBe(false);

	harold.emit('bar');

	expect(count).toBe(0);
});

test('onError', () => {
	const error = new Error('test');
	const errors: SubscriptionError[][] = [];

	let count = 0;

	const harold = herald<Pick<Events, 'bar'>>({
		names: ['bar'],
		onError: items => {
			errors.push(items);
		},
	});

	const failing = harold.subscribe('bar', () => {
		throw error;
	});

	harold.subscribe('bar', () => {
		count += 1;
	});

	harold.emit('bar');

	expect(count).toBe(1);
	expect(errors).toHaveLength(1);
	expect(errors[0]).toHaveLength(1);
	expect(errors[0][0].error).toBe(error);
	expect(errors[0][0].subscription).toBe(failing);

	failing.unsubscribe();

	harold.emit('bar');

	expect(count).toBe(2);
	expect(errors).toHaveLength(1);

	const throwing = herald<Pick<Events, 'bar'>>({
		names: ['bar'],
	});

	throwing.subscribe('bar', () => {
		throw error;
	});

	expect(() => throwing.emit('bar')).toThrow(AggregateError);
});

test('unsubscribe during emit', () => {
	const calls: string[] = [];

	const harold = herald<Pick<Events, 'bar'>>({
		names: ['bar'],
	});

	const first = harold.subscribe('bar', () => {
		calls.push('first');

		first.unsubscribe();
		second.unsubscribe();
	});

	const second = harold.subscribe('bar', () => {
		calls.push('second');
	});

	const third = harold.subscribe('bar', () => {
		calls.push('third');
	});

	harold.emit('bar');

	expect(calls).toEqual(['first', 'third']);
	expect([first.active, second.active, third.active]).toEqual([false, false, true]);

	harold.emit('bar');

	expect(calls).toEqual(['first', 'third', 'third']);
	expect(harold.observed('bar')).toBe(true);

	third.unsubscribe();

	expect(harold.observed('bar')).toBe(false);
});
