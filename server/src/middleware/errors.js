// An error that already knows its status code. Routes throw it; errorHandler turns it into JSON.
//   throw new HttpError(403, 'You can only change your own bookings.');
// problems (optional) is the same [{ rule, message }] list the front end's checkHouseRules returns.
export class HttpError extends Error {
  constructor(status, message, problems) {
    super(message);
    this.status = status;
    this.problems = problems;
  }
}

// Any /api path no route answered.
export function notFound(req, res, next) {
  next(new HttpError(404, `There is no ${req.method} ${req.originalUrl} in this API.`));
}

// The single error handler: every failure anywhere in the stack ends here and leaves as
// { error, problems? } with a sensible status. Express 5 also sends errors thrown in async routes here.
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  let status = err.status ?? 500;
  let message = err.message;

  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'The request body is not valid JSON.';
  } else if (err.code === 11000) {
    // A unique index refused a second copy, for example registering an email that already has an account.
    const field = Object.keys(err.keyValue ?? err.keyPattern ?? {})[0];
    status = 409;
    message = field === 'email' ? 'An account with this email already exists. Sign in instead.' : `That ${field ?? 'value'} is already taken.`;
  } else if (err.name === 'ValidationError' || err.name === 'CastError') {
    status = 400;
    message = Object.values(err.errors ?? {})[0]?.message ?? 'A field has the wrong type.';
  } else if (status === 500) {
    console.error(err);   // the details stay in the server log; the user gets a plain sentence
    message = 'Something went wrong on the server. Try again in a moment.';
  }

  res.status(status).json({ error: message, ...(err.problems && { problems: err.problems }) });
}
