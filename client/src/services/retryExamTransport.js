/** Retry only operations that are safe to replay, such as an attempt-ID submission. */
export async function retryExamTransport(
  send,
  isTransient = isBrowserTransportError,
) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await send();
    } catch (error) {
      if (attempt >= 2 || !isTransient(error)) throw error;
      // Spread reconnections when a classroom shares the same interruption.
      const delay = (350 + Math.random() * 500) * (attempt + 1);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

function isBrowserTransportError(error) {
  return (
    globalThis.navigator?.onLine !== false &&
    !error.response &&
    ["ERR_NETWORK", "ECONNABORTED", "ETIMEDOUT"].includes(error.code)
  );
}
