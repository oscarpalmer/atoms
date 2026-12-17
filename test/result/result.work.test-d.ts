import {expectTypeOf, test} from 'vite-plus/test';
import {attempt, attemptPipe, type Result} from '../../src';
import {returnsNever} from '../.fixtures/callback.fixture';

test('pipe: never', () => {
	expectTypeOf(attemptPipe(attempt(returnsNever))).toEqualTypeOf<Result<never>>();
});
