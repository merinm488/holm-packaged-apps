import { buildSchema, graphql } from 'graphql';
import { createTransport } from '@graphiql/toolkit';

const schema = buildSchema(`
  "A fictional reading room, served entirely in your browser."
  type Query {
    "Find books, optionally filtered by category."
    books(category: Category): [Book!]!
  }
  enum Category { NATURE SCIENCE }
  type Book { title: String!, category: Category!, year: Int! }
`);
const books = [
  { title: 'Field Notes from Juniper Lake', category: 'NATURE', year: 2023 },
  { title: 'The Practical Star Atlas', category: 'SCIENCE', year: 2022 },
  { title: 'Life on the Tidal Flats', category: 'NATURE', year: 2025 },
];
export const sampleQuery = `query ReadingRoom {
  books {
    title
    category
    year
  }
}`;
export const localTransport = {
  url: 'Local demo (no endpoint)',
  method: 'POST',
  supportedMethods: [],
  async send({ query, variables, operationName }) {
    const start = performance.now();
    const body = await graphql({
      schema, source: query, variableValues: variables, operationName,
      rootValue: { books: ({ category }) => books.filter(book => !category || book.category === category) },
    });
    return { ok: !body.errors, body, timing: { totalMs: performance.now() - start }, size: {} };
  },
};

export function configuredEndpoint(value) {
  if (value === null) return null;
  if (typeof value !== 'string' || !value.trim()) throw new Error('Configure an endpoint URL or leave it null.');
  const url = new URL(value, location.origin);
  if ((url.protocol !== 'https:' && url.origin !== location.origin) || url.username || url.password || url.hash) {
    throw new Error('Configure an HTTPS GraphQL endpoint or a same-origin path without credentials or a fragment.');
  }
  return url;
}

export function endpointTransport(url, signal) {
  return createTransport({
    url: url.href,
    fetch: (input, init) => fetch(input, {
      ...init,
      credentials: 'omit',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal: init?.signal ? AbortSignal.any([signal, init.signal]) : signal,
    }),
  });
}
