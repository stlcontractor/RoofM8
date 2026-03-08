import { z } from 'zod';
import { insertMeasurementSchema, measurements } from './schema';

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
};

export const api = {
  measurements: {
    list: {
      method: 'GET' as const,
      path: '/api/measurements' as const,
      responses: {
        200: z.array(z.custom<typeof measurements.$inferSelect>()),
      },
    },
    create: {
      method: 'POST' as const,
      path: '/api/measurements' as const,
      input: z.object({
        address: z.string(),
        jobId: z.string().optional(),
      }),
      responses: {
        201: z.custom<typeof measurements.$inferSelect>(),
        400: errorSchemas.validation,
        500: errorSchemas.internal,
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/measurements/:id' as const,
      responses: {
        200: z.custom<typeof measurements.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
  },
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}

export type MeasurementResponse = z.infer<typeof api.measurements.create.responses[201]>;
export type MeasurementsListResponse = z.infer<typeof api.measurements.list.responses[200]>;
