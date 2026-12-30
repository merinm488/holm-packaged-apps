// This module uses only Holm runtime APIs and standard Fetch/JS APIs.
const WORKSPACES = "workspaces";
const MAX_BYTES = 256 * 1024;
const ID = /^[a-z0-9_-]{1,100}$/i;

class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const fail = (status, message) => {
  throw new ApiError(status, message);
};
const json = (body, status = 200) =>
  Response.json(body, {
    status,
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
const isRecord = (value) =>
  value !== null && typeof value === "object" && !Array.isArray(value);
const matches = (value, regex) =>
  typeof value === "string" && regex.test(value);
const safeInteger = (value) => Number.isSafeInteger(value) && value >= 0;

async function readJSON(request) {
  if (
    request.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !==
    "application/json"
  ) {
    fail(415, "Expected application/json.");
  }
  if (Number(request.headers.get("content-length")) > MAX_BYTES)
    fail(413, "Collections exceed the storage limit.");
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > MAX_BYTES)
    fail(413, "Collections exceed the storage limit.");
  let value;
  try {
    value = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    fail(400, "Invalid JSON.");
  }
  if (!isRecord(value)) fail(400, "Expected a JSON object.");
  return value;
}

function bounded(value, max, label) {
  if (typeof value !== "string" || value.length > max)
    fail(400, `Invalid ${label}.`);
  return value;
}

// Older snapshots can materialize absent optional fields as null. Keep
// them absent both in stored data and in the CollectionsStorage response.
function optionalText(entry, key, max) {
  const value = entry[key];
  return value == null ? {} : { [key]: bounded(value, max, key) };
}

function metadata(entry, ids) {
  if (
    !isRecord(entry) ||
    !matches(entry.id, ID) ||
    ids.has(entry.id) ||
    !safeInteger(entry.createdAt) ||
    !safeInteger(entry.updatedAt)
  )
    fail(400, "Invalid or duplicate collection item.");
  ids.add(entry.id);
  return {
    id: entry.id,
    name: bounded(entry.name, 256, "name"),
    ...optionalText(entry, "description", 4000),
    createdAt: entry.createdAt,
    updatedAt: entry.updatedAt,
  };
}

function validateCollections(collections) {
  if (!Array.isArray(collections) || collections.length > 100)
    fail(400, "Expected at most 100 collections.");
  const collectionIds = new Set(),
    itemIds = new Set();
  return collections.map((collection) => {
    const group = metadata(collection, collectionIds);
    if (!Array.isArray(collection.items) || collection.items.length > 500)
      fail(400, "Expected at most 500 operations per collection.");
    const items = collection.items.map((item) => {
      const info = metadata(item, itemIds);
      if (
        item.headers !== undefined &&
        (typeof item.headers !== "string" ||
          !/^(?:\s*|\s*\{\s*\}\s*)$/.test(item.headers))
      ) {
        fail(400, "Remove request headers before saving an operation.");
      }
      return {
        ...info,
        query: bounded(item.query, 64_000, "operation text"),
        ...optionalText(item, "variables", 32_000),
      };
    });
    return { ...group, items };
  });
}

const snapshot = (ds) => ds.findOne(WORKSPACES, { key: "collections" });

const routes = {
  "/api/session": ["GET"],
  "/api/collections": ["GET", "PUT"],
};

async function api(request, holm, url) {
  const { method } = request;
  const route = url.pathname;
  const methods = Object.hasOwn(routes, route) ? routes[route] : null;
  if (!methods) fail(404, "Not found.");
  if (!methods.includes(method))
    return new Response(null, {
      status: 405,
      headers: { Allow: methods.join(", "), "Cache-Control": "no-store" },
    });

  const member = holm.auth.isLoggedIn() ? holm.auth.getMember() : null;
  if (route === "/api/session")
    return json({
      member: member
        ? {
            id: member.id,
            name: member.name ?? "",
            picture: member.picture ?? null,
          }
        : null,
      loginURL: holm.auth.getLoginURL("/"),
      accountURL: member ? holm.auth.getAccountURL("/") : null,
      logoutURL: member ? holm.auth.getLogoutURL() : null,
    });
  if (!member?.id) fail(401, "Sign in to access this workspace.");

  let body;
  if (method !== "GET") {
    if (request.headers.get("origin") !== url.origin)
      fail(403, "Only same-origin requests are accepted.");
    body = await readJSON(request);
    if (body.account !== member.id)
      fail(403, "Your account changed. Reload this page.");
  } else if (request.headers.get("x-workspace-account") !== member.id) {
    fail(403, "Your account changed. Reload this page.");
  }

  const ds = holm.app.member.ds;
  if (method === "GET") {
    const row = snapshot(ds);
    return json({
      revision: row?.revision ?? 0,
      collections: validateCollections(row?.collections ?? []),
    });
  }
  if (!safeInteger(body.revision)) fail(400, "Invalid collection revision.");
  const collections = validateCollections(body.collections);
  return json(
    ds.transaction((tx) => {
      const row = snapshot(tx);
      const revision = row?.revision ?? 0;
      if (body.revision !== revision) return null;
      const next = { revision: revision + 1, collections };
      if (row) tx.update(WORKSPACES, { id: row.id }, { $set: next });
      else tx.insert(WORKSPACES, { key: "collections", ...next });
      return { revision: next.revision };
    }) ??
      fail(
        409,
        "Collections changed in another session. Copy any unsaved work, then refresh this page.",
      ),
  );
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith("/api/")) return env.holm.web.fetch(request);
    try {
      return await api(request, env.holm, url);
    } catch (error) {
      if (error instanceof ApiError)
        return json({ error: error.message }, error.status);
      return json(
        { error: "Workspace storage is unavailable. Try again later." },
        503,
      );
    }
  },
};
