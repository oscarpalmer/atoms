import {getVariable, isType} from './helpers.js';

/**
 * Get the only expression in a function's body
 *
 * @param {any} node
 * @returns {any}
 */
function getExpression(node) {
	const {body} = node;

	if (body.type !== 'BlockStatement') {
		return body;
	}

	return body.body.length === 1 ? body.body[0].expression : undefined;
}

/**
 * @param {any} node
 * @returns {boolean}
 */
function isFreezable(node) {
	if (node.type === 'NewExpression') {
		return freezableConstructors.has(node.callee.name);
	}

	return !(isFunction(node) || node.type === 'ClassExpression' || node.type === 'ThisExpression');
}

/**
 * @param {any} node
 * @returns {boolean}
 */
function isFunction(node) {
	return node.type === 'ArrowFunctionExpression' || node.type === 'FunctionExpression';
}

/**
 * @param {any} node
 * @returns {boolean}
 */
function isRandomCall(node) {
	return node.callee?.object?.name === 'Math' && node.callee.property.name === 'random';
}

/**
 * Is the Promise only used to wait for a timer?
 *
 * _(`delay` does not use a timer when there's no time to wait, so `0` is ignored)_
 *
 * @type {import('./helpers.js').Validator}
 */
export function validateDelay(_, node) {
	const [executor] = node.arguments;

	if (!isFunction(executor)) {
		return false;
	}

	const call = getExpression(executor);

	if (call?.callee?.name !== 'setTimeout' || call.arguments.length !== 2) {
		return false;
	}

	const [callback, time] = call.arguments;
	const {name} = executor.params[0];

	if (name == null || time.value === 0) {
		return false;
	}

	if (!isFunction(callback)) {
		return callback.name === name;
	}

	const resolved = getExpression(callback);

	return resolved?.callee?.name === name && resolved.arguments.length === 0;
}

/**
 * Is the value something that could be frozen by `flatFreeze`?
 *
 * _(Class instances and functions are ignored by `flatFreeze`)_
 *
 * @type {import('./helpers.js').Validator}
 */
export function validateFlatFreeze(context, node) {
	const [value] = node.arguments;

	if (value.type !== 'Identifier') {
		return isFreezable(value);
	}

	const definition = getVariable(context, value)?.defs[0];

	if (definition == null) {
		return true;
	}

	const {name, type} = definition;

	if (type === 'ClassName' || type === 'FunctionName') {
		return false;
	}

	const {init, id} = name.parent;

	return init == null || id !== name || isFreezable(init);
}

/**
 * Is the array flattened to a specific depth?
 *
 * _(`flatten` flattens all levels by default, while `flat` only flattens one)_
 *
 * @type {import('./helpers.js').Validator}
 */
export function validateFlatten(_, node) {
	return node.arguments.length > 0;
}

/**
 * Is the item retrieved using a random index for the same array?
 *
 * @type {import('./helpers.js').Validator}
 */
export function validateRandomItem(context, node) {
	const {object, parent, property} = node;

	if (parent.type === 'AssignmentExpression' && parent.left === node) {
		return false;
	}

	const {left, right} = property.arguments[0];

	const length = isRandomCall(left) ? right : isRandomCall(right) ? left : undefined;

	return (
		length?.property?.name === 'length' &&
		context.sourceCode.getText(length.object) === context.sourceCode.getText(object)
	);
}

/**
 * Is the mapped array filtered without using the mapped array itself?
 *
 * @type {import('./helpers.js').Validator}
 */
export function validateReverseSelect(_, node) {
	const [filter] = node.arguments;

	return !isFunction(filter) || filter.params.length < 3;
}

/**
 * Is the filtered array mapped without using indices?
 *
 * _(`select` uses indices from the original array, not the filtered one)_
 *
 * @type {import('./helpers.js').Validator}
 */
export function validateSelect(_, node) {
	const [mapper] = node.arguments;

	return !isFunction(mapper) || mapper.params.length < 2;
}

/**
 * Is the array sorted, and not shuffled?
 *
 * @type {import('./helpers.js').Validator}
 */
export function validateSort(context, node) {
	const [comparator] = node.arguments;

	return comparator == null || !context.sourceCode.getText(comparator).includes('Math.random()');
}

/**
 * Is a value from each item added to the total, and nothing else?
 *
 * @type {import('./helpers.js').Validator}
 */
export function validateSum(context, node) {
	const [callback, initial] = node.arguments;
	const {left, right} = callback.body;
	const {name} = callback.params[0];

	if (name == null || typeof initial.value !== 'number') {
		return false;
	}

	const added = left.name === name ? right : right.name === name ? left : undefined;

	return added != null && !context.sourceCode.getTokens(added).some(token => token.value === name);
}

/**
 * Is the Set created from what could be an array?
 *
 * _(`unique` returns an empty array for iterators and strings)_
 *
 * @type {import('./helpers.js').Validator}
 */
export function validateUnique(context, node) {
	const set = node.type === 'ArrayExpression' ? node.elements[0].argument : node.arguments[0];
	const [source] = set.arguments;

	if (isType('string', context, source)) {
		return false;
	}

	const {object, property} = source.callee ?? {};

	return object?.name === 'Object' || !iteratorMethods.has(property?.name);
}

const freezableConstructors = new Set(['Array', 'Map', 'Object', 'Set']);

const iteratorMethods = new Set(['entries', 'keys', 'values']);
