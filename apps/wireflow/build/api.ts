import { MAX_FILE_BYTES, parseFile, serializeFile } from "@/lib/diagram/file";

type Copy = { id: string; title: string; savedAt: number; blobId: string };
type CopyPage = { rows?: Copy[] | null; cursor?: string | null } | Copy[];
type Member = { id: string; name?: string; picture?: string };
type Env = { holm: {
  auth: {
    getMember(): Member | null;
    getLoginURL(path: string): string;
    getAccountURL(path: string): string;
    getLogoutURL(): string;
  };
  app: { member: {
    ds: {
      insert(collection: string, value: Omit<Copy, "id">): string;
      find(collection: string, query: object, options: { page: true; limit: number; cursor?: string }): CopyPage;
      findOne(collection: string, id: string): Copy | null;
      delete(collection: string, query: { id: string }): unknown;
    };
    s3: {
      put(path: string, bytes: ArrayBuffer, mime: string): unknown;
      get(path: string): { data: ArrayBuffer } | null;
      delete(path: string): unknown;
    };
  } };
  web: { fetch(request: Request): Response };
} };

const COLLECTION = "diagram_copies";
const ROOT = "/api/wireflow";
const COPIES = ROOT + "/copies";
const MIME = "application/json";
const PRIVATE = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
const ID = /^[a-zA-Z0-9_-]{1,128}$/;
const blobPath = (id: string) => "copies/" + id + ".json";
const json = (data: unknown, status = 200) => Response.json(data, { status, headers: PRIVATE });
const failure = (status: number, error: string) => json({ error }, status);
const publicCopy = ({ id, title, savedAt }: Copy) => ({ id, title, savedAt });

// Raw handlers own their response headers. Same-origin writes are deliberately
// checked here too; no CORS, cookies or caller-provided IDs select an owner.
function sameOrigin(request: Request, url: URL) {
  const origin = request.headers.get("origin");
  if (origin) return origin === url.origin;
  const referer = request.headers.get("referer");
  try { return !!referer && new URL(referer).origin === url.origin; } catch { return false; }
}

const app = {
  async fetch(request: Request, { holm }: Env): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;
    const { method } = request;
    if ((pathname === "/app" || pathname === "/app/") && (method === "GET" || method === "HEAD")) {
      return holm.web.fetch(new Request(new URL("/", url), request));
    }
    if (!pathname.startsWith(ROOT + "/")) return holm.web.fetch(request);
    const member = holm.auth.getMember();
    if (pathname === ROOT + "/session" && method === "GET") {
      return json({
        member: member && { id: member.id, name: member.name ?? "Member", picture: member.picture },
        loginURL: holm.auth.getLoginURL("/app"),
        ...(member && { accountURL: holm.auth.getAccountURL("/app"), logoutURL: holm.auth.getLogoutURL() }),
      });
    }
    if (!member) return failure(401, "Sign in to use saved copies.");
    // A panel left open under one account must not write to (or open from) a
    // different account if another tab changed the session in the meantime.
    if (request.headers.get("x-wireflow-member") !== member.id) return failure(403, "Your sign-in changed. Close and reopen the Save dialog.");
    if (method !== "GET" && !sameOrigin(request, url)) return failure(403, "Open the editor on this node to make changes.");

    const { ds, s3 } = holm.app.member;
    if (pathname === COPIES && method === "GET") {
      const cursor = url.searchParams.get("cursor") || undefined;
      const page = ds.find(COLLECTION, {}, { page: true, limit: 25, ...(cursor && { cursor }) });
      // The runtime can return an empty page without a rows array, or a plain list.
      const rows = Array.isArray(page) ? page : page.rows ?? [];
      return json({ copies: rows.map(publicCopy), cursor: Array.isArray(page) ? "" : page.cursor ?? "" });
    }
    if (pathname === COPIES && method === "POST") {
      let title: string;
      try { title = decodeURIComponent(request.headers.get("x-wireflow-title") ?? "").trim(); }
      catch { return failure(400, "Invalid copy name."); }
      if (!title || title.length > 100) return failure(400, "Enter a name between 1 and 100 characters.");
      if (request.headers.get("content-type")?.split(";")[0].trim() !== MIME) return failure(415, "Use a Wireflow JSON diagram.");
      const bytes = await request.arrayBuffer();
      if (bytes.byteLength > MAX_FILE_BYTES) return failure(413, "This diagram exceeds the 5 MiB Wireflow file limit.");
      let canonical: ArrayBuffer;
      try {
        const { diagram, dropped } = parseFile(new TextDecoder().decode(bytes));
        if (dropped.nodes || dropped.edges || dropped.parents) return failure(422, "This diagram contains items that cannot be saved. Your local diagram is unchanged.");
        canonical = new TextEncoder().encode(serializeFile(diagram)).buffer;
      } catch {
        return failure(422, "This is not a supported Wireflow diagram.");
      }
      if (canonical.byteLength > MAX_FILE_BYTES) return failure(413, "This diagram exceeds the 5 MiB Wireflow file limit.");
      // New copies never overwrite an existing object. Publish to the list
      // only after the blob has been stored successfully.
      const blobId = crypto.randomUUID();
      const savedAt = Date.now();
      s3.put(blobPath(blobId), canonical, MIME);
      let id: string;
      try { id = ds.insert(COLLECTION, { blobId, title, savedAt }); }
      catch (error) {
        try { s3.delete(blobPath(blobId)); } catch { /* preserve the original storage error */ }
        throw error;
      }
      return json({ copy: { id, title, savedAt } }, 201);
    }
    if (pathname.startsWith(COPIES + "/") && method === "GET") {
      const id = pathname.slice(COPIES.length + 1);
      const copy = ID.test(id) ? ds.findOne(COLLECTION, id) : null;
      const blob = copy && s3.get(blobPath(copy.blobId));
      if (!blob) return failure(404, "Saved copy not found.");
      return new Response(blob.data, { headers: { ...PRIVATE, "Content-Type": MIME } });
    }
    if (pathname.startsWith(COPIES + "/") && method === "DELETE") {
      const id = pathname.slice(COPIES.length + 1);
      const copy = ID.test(id) ? ds.findOne(COLLECTION, id) : null;
      if (!copy) return failure(404, "Saved copy not found.");
      // Delete bytes first. If storage refuses, the copy remains listed and
      // the user can retry. A retry after a metadata failure is harmless.
      s3.delete(blobPath(copy.blobId));
      ds.delete(COLLECTION, { id });
      return new Response(null, { status: 204, headers: PRIVATE });
    }
    return failure(404, "Not found.");
  },
};

export default app;
