import {expect, test} from 'vite-plus/test';
import {clone, copy, deregisterCloner, isPlainObject} from '../../src';
import {TestCloneItem} from '../.fixtures/clone.fixture';

test('instance', () => {
	const original = new TestCloneItem(1, 'Hello');

	let cloned = clone(original);
	let copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(isPlainObject(cloned)).toBe(false);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(copied).toBe(original);

	clone.register(TestCloneItem);

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(cloned.id).toBe(original.id);
	expect(cloned.name).toBe('clone');
	expect(copied).toBe(original);

	clone.register(TestCloneItem, 'custom');

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(cloned.id).toBe(original.id);
	expect(cloned.name).toBe('custom');
	expect(copied).toBe(original);

	clone.register(TestCloneItem, value => new TestCloneItem(value.id, 'callback'));

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(cloned.id).toBe(original.id);
	expect(cloned.name).toBe('callback');
	expect(copied).toBe(original);

	clone.deregister(TestCloneItem);

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(isPlainObject(cloned)).toBe(false);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(copied).toBe(original);

	clone.register(TestCloneItem, 'nonExistentMethod');

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(isPlainObject(cloned)).toBe(false);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(copied).toBe(original);

	deregisterCloner(TestCloneItem);

	clone.register(TestCloneItem, clone);

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(isPlainObject(cloned)).toBe(false);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(copied).toBe(original);

	clone.register(TestCloneItem, 123 as never);

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(isPlainObject(cloned)).toBe(false);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(copied).toBe(original);

	clone.register(123 as never, 'custom');

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(isPlainObject(cloned)).toBe(false);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(copied).toBe(original);

	clone.deregister(123 as never);
});

test('instance: constructor is not a function', () => {
	function Test() {}
	Test.prototype.constructor = 'bad';

	// @ts-expect-error Testing old school constructor assignment
	const original = new Test();

	const cloned = clone(original);

	expect(cloned).toEqual(original);
	expect(cloned).not.toBe(original);
});

test('instance: own properties', () => {
	const original = new TestCloneItem(1, 'Hello') as TestCloneItem & {
		nested: {value: number};
		readonly computed: string;
	};

	const getter = () => original.name.toUpperCase();

	original.nested = {value: 1};

	Object.defineProperty(original, 'computed', {enumerable: true, get: getter});

	const cloned = clone(original);

	expect(cloned).not.toBe(original);
	expect(cloned).toBeInstanceOf(TestCloneItem);

	// Data properties are cloned, accessors are kept as they are
	expect(cloned.nested).toEqual(original.nested);
	expect(cloned.nested).not.toBe(original.nested);

	expect(Object.getOwnPropertyDescriptor(cloned, 'computed')?.get).toBe(getter);
	expect(cloned.computed).toBe('HELLO');
});
