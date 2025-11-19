const Joi = require("joi");

/**
 * Joi schema to validate a DNS record input.
 * - type: must be either "A" or "CNAME"
 * - hostname: must be a valid hostname
 * - value:
 *    - if type is "A": must be a valid IPv4 address
 *    - if type is "CNAME": must be a valid hostname
 * - ttl (optional): must be an integer ≥ 1
 */
const addRecordSchema = Joi.object({
  type: Joi.string().valid("A", "CNAME").required().messages({
    "any.only": `"type" must be either 'A' or 'CNAME'`,
    "any.required": `"type" is required`,
  }),

  hostname: Joi.string().hostname().required().messages({
    "string.hostname": `"hostname" must be a valid hostname`,
    "any.required": `"hostname" is required`,
  }),

  value: Joi.when("type", {
    is: "A",
    then: Joi.string()
      .ip({ version: ["ipv4"] })
      .required()
      .messages({
        "string.ip": `"value" must be a valid IPv4 address for type 'A'`,
        "any.required": `"value" is required for type 'A'`,
      }),
    otherwise: Joi.string().hostname().required().messages({
      "string.hostname": `"value" must be a valid hostname for type 'CNAME'`,
      "any.required": `"value" is required for type 'CNAME'`,
    }),
  }),

  ttl: Joi.number().integer().min(1).messages({
    "number.base": `"ttl" must be a number`,
    "number.min": `"ttl" must be at least 1 second`,
  }),
});

module.exports = { addRecordSchema };
