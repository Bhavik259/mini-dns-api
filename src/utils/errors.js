/**
 * Centralized error utility for consistent HTTP error responses.
 * Each function returns a structured error object with status code and message.
 */

/**
 * Generates a 400 Bad Request error.
 * @param {string} message - Description of the error
 * @returns {{status: number, message: string}}
 */
function badRequest(message) {
  return { status: 400, message };
}

/**
 * Generates a 409 Conflict error.
 * Typically used when a resource already exists or violates constraints.
 * @param {string} message
 * @returns {{status: number, message: string}}
 */
function conflict(message) {
  return { status: 409, message };
}

/**
 * Generates a 404 Not Found error.
 * Used when a requested resource cannot be located.
 * @param {string} message
 * @returns {{status: number, message: string}}
 */
function notFound(message) {
  return { status: 404, message };
}

module.exports = {
  badRequest,
  conflict,
  notFound,
};
