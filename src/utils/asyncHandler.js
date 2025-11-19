/**
 * Async Handler Wrapper
 * Menghindari penggunaan try-catch berulang di setiap async route handler
 * Otomatis menangkap error dan meneruskannya ke error middleware
 */

/**
 * Wrapper untuk async function di Express
 * @param {Function} fn - Async function yang akan di-wrap
 * @returns {Function} Express middleware function
 *
 * @example
 * router.get('/users', asyncHandler(async (req, res) => {
 *   const users = await User.findAll();
 *   res.json(users);
 * }));
 */
export const asyncHandler = (fn) => {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
};

/**
 * Alternative syntax (default export)
 */
export default asyncHandler;
