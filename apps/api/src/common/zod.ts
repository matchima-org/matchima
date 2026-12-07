import { applyDecorators, BadRequestException, type PipeTransform } from '@nestjs/common';
import { ApiBody, ApiQuery } from '@nestjs/swagger';
import { z, type ZodType } from 'zod';

/** Validates input with the shared Zod schema at the api boundary (CLAUDE.md §7). */
export class ZodPipe<T extends ZodType> implements PipeTransform<unknown, z.infer<T>> {
  constructor(private readonly schema: T) {}
  transform(value: unknown): z.infer<T> {
    // Missing optional params stay undefined; a missing body/query object is validated as {} (so defaults apply).
    let r = this.schema.safeParse(value);
    if (!r.success && value === undefined) r = this.schema.safeParse({});
    if (!r.success) {
      throw new BadRequestException({
        code: 'VALIDATION',
        message: r.error.issues[0]?.message ?? 'ข้อมูลไม่ถูกต้อง',
        issues: r.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
      });
    }
    return r.data;
  }
}

const jsonSchema = (schema: ZodType) =>
  z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }) as Record<string, unknown>;

/** OpenAPI body documentation generated from the same Zod schema. */
export const ApiZodBody = (schema: ZodType) =>
  applyDecorators(ApiBody({ schema: jsonSchema(schema) }));

export const ApiZodQuery = (schema: ZodType) => {
  const js = jsonSchema(schema) as {
    properties?: Record<string, Record<string, unknown>>;
    required?: string[];
  };
  return applyDecorators(
    ...Object.entries(js.properties ?? {}).map(([name, s]) =>
      ApiQuery({ name, required: js.required?.includes(name) ?? false, schema: s }),
    ),
  );
};
