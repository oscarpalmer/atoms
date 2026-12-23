export {attempt} from '../internal/result/attempt';
export {
	isAsyncResult,
	isError,
	isErrorLike,
	isOk,
	isOkLike,
	isResult,
	isResultLike,
	isTaggedError,
} from '../internal/result/is';
export {match} from '../internal/result/match';
export {expectUnwrap, toPromise, unwrap} from '../internal/result/misc';
export {taggedError} from '../internal/result/tagged';
export {
	collect,
	error,
	ok,
	parseError,
	parseOk,
	parseResult,
	tap,
	tapError,
} from '../internal/result/value';
