const message = "Prefer 'attempt' (@oscarpalmer/atoms) instead of try-catch blocks";

const selector = 'TryStatement';

export default {
	message,
	name: 'attempt',
	selectors: [selector],
	value: {
		create(context) {
			return {
				TryStatement(node) {
					context.report({
						message,
						loc: context.sourceCode.getFirstToken(node).loc,
					});
				},
			};
		},
		meta: {
			docs: {
				description: message,
			},
			type: 'suggestion',
		},
	},
};
