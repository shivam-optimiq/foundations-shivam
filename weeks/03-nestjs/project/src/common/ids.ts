import { z } from 'zod';

// a real id: whole number, above 0, small enough for a Postgres integer
export const idSchema = z.number().int().positive().max(2_147_483_647);

// ids in a URL or header are text ("5"), so turn them into a number first
export const idFromText = z.coerce.number().pipe(idSchema);
