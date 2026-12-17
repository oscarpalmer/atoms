import {PLAN_SYMBOL_SIGNAL, type AsyncPlanState, type PlanState} from '../../models/plan.model';
import {createAborter} from '../aborter';
import {isError, isOk} from '../result/is';

// #region Functions

async function asyncAbort(
	generator: AsyncGenerator,
	signal: AbortSignal,
	input: unknown,
): Promise<void> {
	try {
		await asyncResolveSignal(generator, signal, await generator.throw(signal.reason));
	} catch {
		// Ignore any errors from the generator, as the run is already failing with the reason
	}

	await asyncCleanup(generator, signal, input);
}

async function asyncCleanup(
	generator: AsyncGenerator,
	signal: AbortSignal,
	input: unknown,
): Promise<void> {
	try {
		const returned = await asyncResolveSignal(generator, signal, await generator.return(input));

		if (returned.done) {
			return;
		}

		let cleanupValue = returned.value;

		while (true) {
			const {done, value} = await asyncResolveSignal(
				generator,
				signal,
				await generator.next(cleanupValue),
			);

			if (done) {
				break;
			}

			cleanupValue = value;
		}
	} catch {
		// Ignore any errors during cleanup
	}
}

export async function asyncGenerate(
	input: AsyncPlanState | ((...args: unknown[]) => AsyncGenerator),
	unwrap: boolean,
	first?: unknown,
	second?: unknown,
): Promise<unknown> {
	const parameters = Array.isArray(first) ? first : [];

	let generator: AsyncGenerator;

	if (typeof input === 'function') {
		generator = input(...parameters);
	} else {
		generator = input.generator(...parameters);
	}

	let rejector: ((reason?: unknown) => void) | undefined;

	const aborter = createAborter(second ?? first, () => {
		rejector?.(aborter?.signal.reason);
	});

	if (aborter?.signal.aborted) {
		throw aborter.signal.reason;
	}

	let abortPromise: Promise<never> | undefined;

	if (aborter != null) {
		abortPromise = new Promise<never>((_, reject) => {
			rejector = reject;
		});
	}

	let success = true;
	let throwing = false;

	let lastError: unknown;
	let lastValue: unknown;

	try {
		while (true) {
			if (aborter?.signal.aborted) {
				throw aborter.signal.reason;
			}

			const resumed = asyncResume(generator, throwing ? lastError : lastValue, throwing);

			const {done, value} = await (abortPromise == null
				? resumed
				: Promise.race([resumed, abortPromise]));

			if (value === PLAN_SYMBOL_SIGNAL) {
				lastError = undefined;
				lastValue = aborter?.signal;
				throwing = false;

				continue;
			}

			const isInstanceOfError = value instanceof Error;

			if (isInstanceOfError || isError(value)) {
				const errorValue = isInstanceOfError ? value : value.error;

				if (done) {
					throw errorValue;
				}

				lastError = errorValue;
				lastValue = undefined;
				throwing = true;

				continue;
			}

			lastError = undefined;
			lastValue = value;
			throwing = false;

			if (done) {
				break;
			}
		}
	} catch (error: unknown) {
		lastError = error;
		success = false;
	} finally {
		aborter?.cancel();
	}

	if (aborter?.signal.aborted) {
		// Not awaited, as the generator may still be busy with a slow step
		void asyncAbort(generator, aborter.signal, lastValue);

		throw aborter.signal.reason;
	}

	if (success) {
		return unwrap && isOk(lastValue) ? lastValue.value : lastValue;
	}

	throw lastError;
}

async function asyncResolveSignal(
	generator: AsyncGenerator,
	signal: AbortSignal,
	result: IteratorResult<unknown>,
): Promise<IteratorResult<unknown>> {
	let resolved = result;

	while (!resolved.done && resolved.value === PLAN_SYMBOL_SIGNAL) {
		resolved = await generator.next(signal);
	}

	return resolved;
}

async function asyncResume(
	generator: AsyncGenerator,
	input: unknown,
	throwing: boolean,
): Promise<{done: boolean; value: unknown}> {
	const {done, value} = await (throwing ? generator.throw(input) : generator.next(input));

	return {value, done: done === true};
}

export function generate(
	input: PlanState | ((...parameters: unknown[]) => Generator),
	parameters: unknown[],
	unwrap: boolean,
): unknown {
	let generator: Generator;

	if (typeof input === 'function') {
		generator = input(...parameters);
	} else {
		generator = input.generator(...parameters);
	}

	let success = true;
	let throwing = false;

	let lastError: unknown;
	let lastValue: unknown;

	try {
		while (true) {
			const {done, value} = resume(generator, throwing ? lastError : lastValue, throwing);

			const isInstanceOfError = value instanceof Error;

			if (isInstanceOfError || isError(value)) {
				const errorValue = isInstanceOfError ? value : value.error;

				if (done) {
					throw errorValue;
				}

				lastError = errorValue;
				lastValue = undefined;
				throwing = true;

				continue;
			}

			lastError = undefined;
			lastValue = value;
			throwing = false;

			if (done) {
				break;
			}
		}
	} catch (error: unknown) {
		lastError = error;
		success = false;
	}

	if (success) {
		return unwrap && isOk(lastValue) ? lastValue.value : lastValue;
	}

	throw lastError;
}

function resume(
	generator: Generator,
	input: unknown,
	throwing: boolean,
): {done: boolean; value: unknown} {
	const {done, value} = throwing ? generator.throw(input) : generator.next(input);

	return {value, done: done === true};
}

// #endregion
