import {expect, test} from 'vite-plus/test';
import {attempt, error, flow, getString, lazy, ok, pipe} from '../../src';
import {
	WORK_MESSAGE_FLOW_ARRAY,
	WORK_MESSAGE_FLOW_PROMISE,
	WORK_MESSAGE_NESTING,
	WORK_MESSAGE_PIPE_ARRAY,
	WORK_MESSAGE_PIPE_PROMISE,
} from '../../src/models/function/work.model';

test('flow: asynchronous', async () => {
	const nameTransformer = flow(
		async (name: string) => name.trim(),
		async name => name.split(' '),
		async parts => parts.map(part => part[0].toUpperCase() + part.slice(1)),
		async parts => parts.join(' '),
	);

	expect(await nameTransformer('  oscar de la renta  ')).toBe('Oscar De La Renta');

	await expect(nameTransformer(123 as never)).rejects.toThrow(Error);

	expect(() => flow(() => {}, 'not a function' as never)).toThrow(WORK_MESSAGE_FLOW_ARRAY);

	const handleResult = flow(
		async (_: unknown) => {},
		async () => 'Test value!',
	);

	try {
		await handleResult(error('Test error!'));
	} catch (err) {
		expect(err).toBe('Test error!');
	}

	await expect(handleResult(ok('Should pass'))).resolves.toBe('Test value!');
});

test('flow: synchronous', () => {
	const nameTransformer = flow(
		(name: string) => name.trim(),
		name => name.split(' '),
		parts => parts.map(part => part[0].toUpperCase() + part.slice(1)),
		parts => parts.join(' '),
	);

	expect(nameTransformer('  oscar de la renta  ')).toBe('Oscar De La Renta');

	expect(() => nameTransformer(123 as never)).toThrow(Error);

	expect(() => flow(() => {}, 'not a function' as never)).toThrow(WORK_MESSAGE_FLOW_ARRAY);

	const handleResult = flow(
		(_: unknown) => {},
		() => 'Test value!',
	);

	expect(() => handleResult(error('Test error!'))).toThrow('Test error!');
	expect(handleResult(ok('Should pass'))).toBe('Test value!');
});

test('pipe: asynchronous', async () => {
	const same = await pipe(
		async () => 123,
		async x => x + 1,
		async x => x * 2,
	);

	const diff = await pipe(
		123,
		async x => x + 1,
		async x => getString(x),
		async x => `${x} is a number`,
	);

	expect(same).toBe(248);
	expect(diff).toBe('124 is a number');

	expect(await pipe(123)).toBe(123);

	expect(() => pipe(123, async (x: number) => x + 1, 'not a function' as never)).toThrow(
		WORK_MESSAGE_PIPE_ARRAY,
	);
});

test('pipe: synchronous', () => {
	const same = pipe(
		123,
		x => x + 1,
		x => x * 2,
	);

	const diff = pipe(
		123,
		x => x + 1,
		x => getString(x),
		x => `${x} is a number`,
	);

	expect(same).toBe(248);
	expect(diff).toBe('124 is a number');

	expect(pipe(123)).toBe(123);

	expect(() => pipe(123, (x: number) => x + 1, 'not a function' as never)).toThrow(
		WORK_MESSAGE_PIPE_ARRAY,
	);
});

test('pipe: asynchronous initial values', async () => {
	expect(await pipe(Promise.resolve(1), x => x + 1)).toBe(2);
	expect(
		await pipe(
			async () => 1,
			x => x + 1,
		),
	).toBe(2);
	expect(await pipe(Promise.resolve(ok(3)), x => x + 1)).toBe(4);

	let received: unknown;

	await pipe(Promise.resolve(ok(ok(1))), x => {
		received = x;
	});

	expect(received).toEqual(ok(1));

	await expect(pipe(Promise.resolve(error('failed')), x => x)).rejects.toBe('failed');
});

test('pipe: asynchronous thunks', async () => {
	expect(
		await pipe(
			1,
			async x => x,
			x => () => Promise.resolve(x + 1),
		),
	).toBe(2);

	expect(
		await pipe(
			1,
			async x => x,
			x => () => Promise.resolve(ok(x + 1)),
		),
	).toBe(2);

	await expect(
		pipe(
			1,
			async x => x,
			() => () => Promise.resolve(error('failed')),
		),
	).rejects.toBe('failed');

	let received: unknown;

	await pipe(
		1,
		async x => x,
		x => () => Promise.resolve(ok(ok(x))),
		x => {
			received = x;
		},
	);

	expect(received).toEqual(ok(1));
});

test('pipe: synchronous promises', () => {
	expect(() => pipe((() => Promise.resolve(1)) as never, (x: number) => x)).toThrow(
		WORK_MESSAGE_PIPE_PROMISE,
	);
});

test('return types', async () => {
	expect(
		flow(
			() => 'Initial value!',
			() => attempt(() => 'Returned value!'),
		)(),
	).toBe('Returned value!');

	expect(
		pipe(
			() => {},
			() => attempt(() => 'Test value!'),
		),
	).toBe('Test value!');

	expect(() =>
		flow(
			() => {},
			() =>
				attempt(() => {
					throw new Error('Test error!');
				}),
		)(),
	).toThrow('Test error!');

	expect(() =>
		pipe(
			() => {},
			() =>
				attempt(() => {
					throw new Error('Test error!');
				}),
		),
	).toThrow('Test error!');

	expect(() => flow(() => {}, (() => Promise.resolve()) as never)()).toThrow(
		WORK_MESSAGE_FLOW_PROMISE,
	);

	expect(() => pipe(() => {}, (() => Promise.resolve()) as never)).toThrow(
		WORK_MESSAGE_PIPE_PROMISE,
	);

	expect(() =>
		flow(
			() => {},
			() => () => () => {},
		)(),
	).toThrow(WORK_MESSAGE_NESTING);

	expect(() =>
		pipe(
			() => {},
			() => () => () => {},
		),
	).toThrow(WORK_MESSAGE_NESTING);
});

test('synchronous: lazy promises are not started', async () => {
	let called = 0;

	const create = () =>
		lazy(async () => {
			called += 1;
		});

	expect(() => flow(create as () => never)()).toThrow(WORK_MESSAGE_FLOW_PROMISE);
	expect(() => pipe(create as never, (x: number) => x)).toThrow(WORK_MESSAGE_PIPE_PROMISE);

	await new Promise(resolve => setTimeout(resolve, 10));

	expect(called).toBe(0);
});

test('synchronous: rejected promises are not unhandled', async () => {
	expect(() => flow((() => Promise.reject(new Error('Test error'))) as () => never)()).toThrow(
		WORK_MESSAGE_FLOW_PROMISE,
	);

	expect(() =>
		pipe((() => Promise.reject(new Error('Test error'))) as never, (x: number) => x),
	).toThrow(WORK_MESSAGE_PIPE_PROMISE);

	await new Promise(resolve => setTimeout(resolve, 10));
});

test('tap: asynchronous', async () => {
	const calls: unknown[] = [];

	const tappedFlow = flow(
		async (value: number) => value ** 2,
		flow.tap(value => {
			calls.push(value);
		}),
		value => value + 1,
	);

	expect(await tappedFlow(2)).toBe(5);

	const tappedPipe = await pipe(
		3,
		async value => value ** 2,
		pipe.tap(value => {
			calls.push(value);
		}),
		value => value + 1,
	);

	expect(tappedPipe).toBe(10);
	expect(calls).toEqual([4, 9]);
});

test('tap: errors', async () => {
	const fail = (_: number): void => {
		throw new Error('Test error');
	};

	expect(() => flow((value: number) => value, flow.tap(fail))(1)).toThrow('Test error');
	expect(() => pipe(1, pipe.tap(fail))).toThrow('Test error');

	await expect(pipe(1, async value => value, pipe.tap(fail))).rejects.toThrow('Test error');
});

test('tap: invalid callback', () => {
	expect(flow((value: number) => value, flow.tap('not a function' as never))(1)).toBe(1);
	expect(pipe(1, pipe.tap(undefined as never))).toBe(1);
});

test('tap: promises', async () => {
	const calls: string[] = [];

	const tapped = pipe(
		2,
		pipe.tap(async () => {
			calls.push('started');

			await Promise.resolve();

			calls.push('finished');
		}),
		value => value ** 2,
	);

	expect(tapped).toBe(4);
	expect(calls).toEqual(['started']);

	expect(
		pipe(
			1,
			pipe.tap(() => Promise.reject(new Error('Test error'))),
		),
	).toBe(1);

	expect(
		pipe(
			1,
			pipe.tap(() =>
				lazy(async () => {
					calls.push('lazy');
				}),
			),
		),
	).toBe(1);

	await new Promise(resolve => setTimeout(resolve, 10));

	expect(calls).toHaveLength(3);
	expect(calls).toContain('finished');
	expect(calls).toContain('lazy');
});

test('tap: synchronous', () => {
	const calls: unknown[] = [];

	const tappedFlow = flow(
		(value: number) => value ** 2,
		flow.tap(value => {
			calls.push(value);
		}),
		value => value + 1,
	);

	expect(tappedFlow(2)).toBe(5);

	const tappedPipe = pipe(
		3,
		pipe.tap(value => {
			calls.push(value);
		}),
		value => value + 1,
	);

	expect(tappedPipe).toBe(4);
	expect(calls).toEqual([4, 3]);

	const original = {id: 1};

	expect(
		pipe(
			original,
			pipe.tap(() => ({id: 2})),
		),
	).toBe(original);
});
