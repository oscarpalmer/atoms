import {packageName} from './helpers.js';
import {allPlugins, recommendedPlugins} from './plugins.js';

/**
 * @param {Record<string, import('./helpers.js').Plugin>} plugins
 * @returns {Record<string, 'warn'>}
 */
function getRules(plugins) {
	return Object.fromEntries(Object.keys(plugins).map(name => [`${packageName}/${name}`, 'warn']));
}

/**
 * Rules for patterns that are better expressed with a single function
 */
export const recommended = getRules(recommendedPlugins);

/**
 * All rules, including the recommended ones
 */
export default getRules(allPlugins);
