import type { RequestHandler } from "express";
import type { ZodType } from "zod";

interface ValidationSchemas {
  body?: ZodType;
  query?: ZodType;
  params?: ZodType;
}

/**
 * Validates and replaces request input with the parsed values, so controllers
 * only see typed, trusted data. Zod failures reach the error handler and become
 * 400 VALIDATION_ERROR with field details.
 */
export function validate(schemas: ValidationSchemas): RequestHandler {
  return (req, _res, next) => {
    try {
      if (schemas.body !== undefined) {
        req.body = schemas.body.parse(req.body) as unknown;
      }
      if (schemas.query !== undefined) {
        const parsedQuery = schemas.query.parse(req.query) as Record<string, unknown>;
        Object.assign(req.query, parsedQuery);
      }
      if (schemas.params !== undefined) {
        req.params = schemas.params.parse(req.params) as typeof req.params;
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
