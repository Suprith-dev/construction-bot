/**
 * Wrapper for async route handlers.
 * Eliminates the need for try/catch blocks in controllers by catching rejected promises
 * and passing them to Express's next() function.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
