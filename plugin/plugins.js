import getStringPlugin from './get-string.js';
import {getPlugin, getPlugins} from './helpers.js';
import {
	assignPlugin,
	clampPlugin,
	clonePlugin,
	delayPlugin,
	equalPlugin,
	flatFreezePlugin,
	groupArraysByPlugin,
	randomItemPlugin,
	reverseSelectPlugin,
	selectPlugin,
	settlePlugin,
	shufflePlugin,
	sumPlugin,
	timesPlugin,
	toMapArraysPlugin,
	uniquePlugin,
} from './patterns.js';
import tryCatchPlugin from './try-catch.js';
import {validateFlatten, validateSort} from './validators.js';

export const arrayPlugins = getPlugins([
	groupArraysByPlugin,
	reverseSelectPlugin,
	selectPlugin,
	shufflePlugin,
	timesPlugin,
	toMapArraysPlugin,
	uniquePlugin,
	getPlugin('array', 'exists', new Set(['includes', 'some'])),
	getPlugin('array', 'filter', new Set(['filter'])),
	getPlugin('array', 'find', new Set(['find'])),
	getPlugin('array', 'findLast', new Set(['findLast'])),
	getPlugin('array', 'flatten', new Set(['flat']), false, false, validateFlatten),
	getPlugin('array', 'indexOf', new Set(['findIndex', 'indexOf'])),
	getPlugin('array', 'lastIndexOf', new Set(['findLastIndex', 'lastIndexOf'])),
	getPlugin('array', 'push', new Set(['push'])),
	getPlugin('array', 'reverse', new Set(['reverse'])),
	getPlugin('array', 'slice', new Set(['slice'])),
	getPlugin('array', 'sort', new Set(['sort']), false, false, validateSort),
	getPlugin('array', 'splice', new Set(['splice'])),
]);

export const mathPlugins = getPlugins([
	sumPlugin,
	getPlugin('math', 'ceil', new Set(['ceil']), true),
	getPlugin('math', 'floor', new Set(['floor']), true),
	getPlugin('math', 'round', new Set(['round']), true),
]);

export const miscPlugins = getPlugins([
	assignPlugin,
	clampPlugin,
	clonePlugin,
	delayPlugin,
	equalPlugin,
	flatFreezePlugin,
	randomItemPlugin,
	settlePlugin,
	tryCatchPlugin,
	getPlugin('number', 'getNumber', new Set(['Number']), true, true),
]);

export const stringPlugins = getPlugins([
	getStringPlugin,
	getPlugin('string', 'endsWith', new Set(['endsWith'])),
	getPlugin('string', 'includes', new Set(['includes'])),
	getPlugin('string', 'lowerCase', new Set(['toLowerCase'])),
	getPlugin('string', 'startsWith', new Set(['startsWith'])),
	getPlugin('string', 'trim', new Set(['trim'])),
	getPlugin('string', 'upperCase', new Set(['toUpperCase'])),
]);

export const allPlugins = {
	...arrayPlugins,
	...mathPlugins,
	...miscPlugins,
	...stringPlugins,
};

export const recommendedPlugins = getPlugins([
	clampPlugin,
	clonePlugin,
	delayPlugin,
	equalPlugin,
	groupArraysByPlugin,
	randomItemPlugin,
	reverseSelectPlugin,
	selectPlugin,
	shufflePlugin,
	sumPlugin,
	timesPlugin,
	toMapArraysPlugin,
	tryCatchPlugin,
	uniquePlugin,
]);
