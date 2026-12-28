// An error that is safe to show to the user as-is.
class HttpError extends Error {
  constructor(status, message, code) {
    super(message);
    this.status = status;
    this.code = code;
    this.expose = true;
  }
}

const httpError = (status, message, code) =>
  new HttpError(status, message, code);

module.exports = { HttpError, httpError };
