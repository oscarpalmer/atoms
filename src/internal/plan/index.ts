import {
	PLAN_SYMBOL_BASE,
	type GenericPlanItem,
	type InternalAsyncPlan,
	type InternalPlan,
} from '../../models/plan.model';
import {attempt} from '../result/attempt';
import {asyncGenerate, generate} from './generate';

// #region Functions

export function attemptRunPlan(this: InternalPlan, ...parameters: unknown[]): unknown {
	return attempt(() => generate(this[PLAN_SYMBOL_BASE], parameters, true));
}

export function getGenerator(this: GenericPlanItem): AsyncGenerator | Generator {
	return this[PLAN_SYMBOL_BASE].generator();
}

export function runAsyncPlan(
	this: InternalAsyncPlan,
	first: never,
	second: never,
): Promise<unknown> {
	return asyncGenerate(this[PLAN_SYMBOL_BASE], false, first, second);
}

export function runPlan(this: InternalPlan, ...parameters: unknown[]): unknown {
	return generate(this[PLAN_SYMBOL_BASE], parameters, false);
}

// #endregion
