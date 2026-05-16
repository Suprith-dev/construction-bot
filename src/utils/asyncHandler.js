/**
 * Wraps async Express route handlers to automatically catch exceptions
 * and pass them to the global error handling middleware.
 * 
 * This prevents Node.js from crashing due to unhandled promise rejections.
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
