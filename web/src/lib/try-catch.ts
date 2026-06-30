// Types for the result tuple with discriminated union
type Success<T> = [data: T, error: null];

type Failure<E> = [data: null, error: E];

type Result<T, E = Error> = Success<T> | Failure<E>;

// Async wrapper function
export async function tryCatch<T, E = Error>(
  promise: Promise<T>,
): Promise<Result<T, E>> {
  try {
    const data = await promise;
    return [data, null];
  } catch (error) {
    return [null, error as E];
  }
}

// Sync wrapper function
export function tryCatchSync<T, E = Error>(fn: () => T): Result<T, E> {
  try {
    const data = fn();
    return [data, null];
  } catch (error) {
    return [null, error as E];
  }
}
