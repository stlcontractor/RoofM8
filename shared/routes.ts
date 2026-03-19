import { z } from 'zod';
import { insertMeasurementSchema, measurements, users, pipeBootSchema } from './schema';
export type { CreateMeasurementRequest } from './schema';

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
  unauthorized: z.object({
    message: z.string(),
  }),
};

export const api = {
  auth: {
    login: {
      method: 'POST' as const,
      path: '/api/auth/login' as const,
      input: z.object({
        email: z.string().email(),
        password: z.string(),
      }),
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: errorSchemas.unauthorized,
        400: errorSchemas.validation,
      },
    },
    me: {
      method: 'GET' as const,
      path: '/api/auth/me' as const,
      responses: {
        200: z.custom<typeof users.$inferSelect>().nullable(),
        401: errorSchemas.unauthorized,
      },
    },
    logout: {
      method: 'POST' as const,
      path: '/api/auth/logout' as const,
      responses: {
        200: z.object({ message: z.string() }),
      },
    },
  },
  measurements: {
    list: {
      method: 'GET' as const,
      path: '/api/measurements' as const,
      responses: {
        200: z.array(z.custom<typeof measurements.$inferSelect>()),
        401: errorSchemas.unauthorized,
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
        401: errorSchemas.unauthorized,
        500: errorSchemas.internal,
      },
    },
    get: {
      method: 'GET' as const,
      path: '/api/measurements/:id' as const,
      responses: {
        200: z.custom<typeof measurements.$inferSelect>(),
        401: errorSchemas.unauthorized,
        404: errorSchemas.notFound,
      },
    },
    updatePipeBoots: {
      method: 'PATCH' as const,
      path: '/api/measurements/:id/pipe-boots' as const,
      input: z.object({
        pipeBoots: z.array(pipeBootSchema),
      }),
      responses: {
        200: z.custom<typeof measurements.$inferSelect>(),
        400: errorSchemas.validation,
        401: errorSchemas.unauthorized,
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
export type CurrentUserResponse = z.infer<typeof api.auth.me.responses[200]>;
