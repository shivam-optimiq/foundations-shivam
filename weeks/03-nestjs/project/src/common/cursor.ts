export interface Cursor {
  createdAt: Date;
  id: number;
}

export class InvalidCursorError extends Error {}

export function encodeCursor(row: Cursor): string {
  return 'v1:' + encodeURIComponent(JSON.stringify([row.createdAt.toISOString(), row.id]));
}

export function decodeCursor(text: string): Cursor {
  if (!text.startsWith('v1:')) throw new InvalidCursorError();

  let data: unknown;
  try {
    data = JSON.parse(decodeURIComponent(text.slice(3)));
  } catch {
    throw new InvalidCursorError();
  }

  if (!Array.isArray(data) || data.length !== 2) throw new InvalidCursorError();
  const [dateText, id] = data as unknown[];
  if (typeof dateText !== 'string' || !Number.isSafeInteger(id)) throw new InvalidCursorError();

  const createdAt = new Date(dateText);
  if (Number.isNaN(createdAt.getTime()) || createdAt.toISOString() !== dateText) {
    throw new InvalidCursorError();
  }
  return { createdAt, id: id as number };
}
