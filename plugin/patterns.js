import {getPatternPlugin} from './helpers.js';
import {
	validateDelay,
	validateFlatFreeze,
	validateRandomItem,
	validateReverseSelect,
	validateSelect,
	validateSum,
	validateUnique,
} from './validators.js';

/**
 * @param {string} first
 * @param {string} second
 * @returns {string}
 */
function getChainSelector(first, second) {
	return `CallExpression[callee.property.name="${second}"][arguments.length=1][callee.object.callee.property.name="${first}"][callee.object.arguments.length=1]`;
}

/**
 * @param {string} outer
 * @param {string} inner
 * @returns {string[]}
 */
function getClampSelectors(outer, inner) {
	return ['arguments.0', 'arguments.1'].map(
		path =>
			`CallExpression${getMethodSelector('Math', outer)}[arguments.length=2]${getMethodSelector('Math', inner, path)}[${path}.arguments.length=2]`,
	);
}

/**
 * @param {string} object
 * @param {string} method
 * @param {string|undefined} path
 * @returns {string}
 */
function getMethodSelector(object, method, path) {
	const prefix = path == null ? '' : `${path}.`;

	return `[${prefix}callee.object.name="${object}"][${prefix}callee.property.name="${method}"]`;
}

/**
 * @param {string} path
 * @returns {string}
 */
function getStringifySelector(path) {
	return `${getMethodSelector('JSON', 'stringify', path)}[${path}.arguments.length=1]`;
}

export const assignPlugin = getPatternPlugin(
	'value.assign',
	"'Object.assign' (nested objects are merged, not replaced)",
	[`CallExpression${getMethodSelector('Object', 'assign')}`],
);

export const clampPlugin = getPatternPlugin('number.clamp', "nested 'Math.max' and 'Math.min'", [
	...getClampSelectors('max', 'min'),
	...getClampSelectors('min', 'max'),
]);

export const clonePlugin = getPatternPlugin(
	'value.clone',
	"'structuredClone' and 'JSON.parse(JSON.stringify(...))'",
	[
		'CallExpression[callee.name="structuredClone"]',
		`CallExpression${getMethodSelector('JSON', 'parse')}[arguments.length=1]${getStringifySelector('arguments.0')}`,
	],
);

export const delayPlugin = getPatternPlugin(
	'promise.delay',
	"a Promise with 'setTimeout'",
	['NewExpression[callee.name="Promise"][arguments.length=1][arguments.0.params.length=1]'],
	validateDelay,
);

export const equalPlugin = getPatternPlugin('value.equal', "comparing 'JSON.stringify' results", [
	`BinaryExpression[operator=/^[!=]==?$/]${getStringifySelector('left')}${getStringifySelector('right')}`,
]);

export const flatFreezePlugin = getPatternPlugin(
	'value.flatFreeze',
	"'Object.freeze'",
	[`CallExpression${getMethodSelector('Object', 'freeze')}[arguments.length=1]`],
	validateFlatFreeze,
);

export const groupArraysByPlugin = getPatternPlugin('array.groupArraysBy', "'Object.groupBy'", [
	`CallExpression${getMethodSelector('Object', 'groupBy')}`,
]);

export const randomItemPlugin = getPatternPlugin(
	'random.getRandomItem',
	'calculating a random index',
	[
		'MemberExpression[computed=true][property.callee.object.name="Math"][property.callee.property.name=/^(floor|trunc)$/][property.arguments.0.operator="*"]',
	],
	validateRandomItem,
);

export const reverseSelectPlugin = getPatternPlugin(
	'array.reverseSelect',
	"'map' followed by 'filter'",
	[getChainSelector('map', 'filter')],
	validateReverseSelect,
);

export const selectPlugin = getPatternPlugin(
	'array.select',
	"'filter' followed by 'map'",
	[getChainSelector('filter', 'map')],
	validateSelect,
);

export const settlePlugin = getPatternPlugin(
	'promise.settle',
	"'Promise.all' and 'Promise.allKeyed' (using the 'bail' strategy), and 'Promise.allSettled'",
	['all', 'allKeyed', 'allSettled'].map(
		method => `CallExpression${getMethodSelector('Promise', method)}`,
	),
);

export const shufflePlugin = getPatternPlugin(
	'array.shuffle',
	"sorting with 'Math.random'",
	['left', 'right', 'test.left', 'test.right'].map(
		path =>
			`CallExpression[callee.property.name=/^(sort|toSorted)$/]${getMethodSelector('Math', 'random', `arguments.0.body.${path}`)}`,
	),
);

export const sumPlugin = getPatternPlugin(
	'math.sum',
	"adding values with 'reduce'",
	[
		'CallExpression[callee.property.name="reduce"][arguments.length=2][arguments.0.params.length=2][arguments.0.body.operator="+"][arguments.1.value=0]',
	],
	validateSum,
);

export const timesPlugin = getPatternPlugin('array.times', "'Array.from({length: ...}, ...)'", [
	`CallExpression${getMethodSelector('Array', 'from')}[arguments.length=2][arguments.0.properties.length=1][arguments.0.properties.0.key.name="length"]`,
]);

export const toMapArraysPlugin = getPatternPlugin('array.toMapArrays', "'Map.groupBy'", [
	`CallExpression${getMethodSelector('Map', 'groupBy')}`,
]);

export const uniquePlugin = getPatternPlugin(
	'array.unique',
	'creating an array from a Set',
	[
		'ArrayExpression[elements.length=1][elements.0.type="SpreadElement"][elements.0.argument.type="NewExpression"][elements.0.argument.callee.name="Set"][elements.0.argument.arguments.length=1]',
		`CallExpression${getMethodSelector('Array', 'from')}[arguments.length=1][arguments.0.type="NewExpression"][arguments.0.callee.name="Set"][arguments.0.arguments.length=1]`,
	],
	validateUnique,
);
