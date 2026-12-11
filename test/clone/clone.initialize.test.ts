import {expect, test} from 'vite-plus/test';
import {clone, initializeCloner} from '../../src';

test('clone, initialize', () => {
	expect(clone.initialize).toBe(initializeCloner);

	const cloner = initializeCloner({
		copyFunctions: true,
	});

	expect(cloner).toBeTypeOf('object');
	expect(cloner.clone).toBeTypeOf('function');
	expect(cloner.deregister).toBeTypeOf('function');
	expect((cloner as any).initialize).toBeUndefined();
	expect(cloner.register).toBeTypeOf('function');

	const fn = () => {};

	expect(cloner.clone(fn)).toBe(fn);

	expect(clone.initialize().clone(fn)).not.toBe(fn);
});

test('clone, initialize: options', () => {
	const fn = () => {};
	const symbol = Symbol('test');

	const options = [
		[{}, false, false],
		[{copyFunctions: true}, true, false],
		[{copySymbols: true}, false, true],
		[{copyFunctions: true, copySymbols: true}, true, true],
		[null, false, false],
		['invalid', false, false],
	] as const;

	for (const [option, copiesFunctions, copiesSymbols] of options) {
		const cloner = initializeCloner(option as never);

		expect(cloner.clone(fn) === fn).toBe(copiesFunctions);
		expect(cloner.clone(symbol) === symbol).toBe(copiesSymbols);
	}
});
