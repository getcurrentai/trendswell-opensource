// Logging helpers.
//
// Rule for this codebase: never log request bodies, API keys, decrypted values
// or whole error objects. Errors from axios carry the request config, which
// includes Authorization headers, so only the short message and the HTTP
// status are ever written out.

const describeError = (error) => {
  const status = error?.response?.status || error?.status;
  const message =
    typeof error?.message === 'string' ? error.message.slice(0, 300) : 'error';
  return status ? `${message} (status ${status})` : message;
};

const logError = (context, error) => {
  console.error(`[trendswell] ${context}: ${describeError(error)}`);
};

const logInfo = (message) => {
  console.log(`[trendswell] ${message}`);
};

module.exports = { logError, logInfo, describeError };
