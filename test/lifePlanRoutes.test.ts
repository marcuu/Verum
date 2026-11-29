// Route-level tests for the Life Plan endpoints: the same auth gate and CSRF
// check as every other route, plus input validation before any DB write.

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";
import { createSessionValue, sessionCookieName } from "@/lib/session";

const cookieJar = new Map<string, string>();
const headerBag = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) =>
      cookieJar.has(name) ? { name, value: cookieJar.get(name)! } : undefined,
  }),
  headers: async () => ({
    get: (name: string) => headerBag.get(name.toLowerCase()) ?? null,
  }),
}));

// Chainable Supabase stub recording writes; reads resolve to `rowResult`.
const writes: Array<{ op: string; row: unknown }> = [];
let rowResult: { data: unknown; error: unknown } = { data: null, error: null };
function chain() {
  const c: Record<string, unknown> = {};
  for (const m of ["select", "order", "eq", "lte", "gte", "single", "maybeSingle"]) c[m] = () => c;
  for (const op of ["insert", "update", "upsert", "delete"]) {
    c[op] = (row?: unknown) => {
      writes.push({ op, row });
      return c;
    };
  }
  c.then = (resolve: (v: unknown) => unknown) => resolve(rowResult);
  return c;
}
vi.mock("@/lib/supabase", () => ({
  getSupabaseAdmin: () => ({ from: () => chain() }),
}));

import { GET as listAnchors, POST as createAnchor } from "@/app/api/anchors/route";
import { PATCH as patchAnchor, DELETE as deleteAnchor } from "@/app/api/anchors/[id]/route";
import { GET as getSettings, PUT as putSettings } from "@/app/api/life-settings/route";
import { GET as listChapters, POST as createChapter } from "@/app/api/chapters/route";
import { PATCH as patchChapter, DELETE as deleteChapter } from "@/app/api/chapters/[id]/route";
import { GET as listRocks, POST as createRock } from "@/app/api/rocks/route";
import { GET as getRock, PATCH as patchRock, DELETE as deleteRock } from "@/app/api/rocks/[id]/route";
import { GET as listAims, POST as createAim } from "@/app/api/aims/route";
import { GET as getAim, PATCH as patchAim, DELETE as deleteAim } from "@/app/api/aims/[id]/route";
import { PATCH as linkEntry } from "@/app/api/entries/[day]/route";

const req = (url: string, method: string, body?: unknown) =>
  new NextRequest(`http://localhost:3000${url}`, {
    method,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

async function login() {
  cookieJar.set(sessionCookieName(), (await createSessionValue())!);
  headerBag.set("origin", "http://localhost:3000");
  headerBag.set("host", "localhost:3000");
}

beforeEach(() => {
  cookieJar.clear();
  headerBag.clear();
  writes.length = 0;
  rowResult = { data: null, error: null };
  process.env.SESSION_SECRET = "test-secret-for-route-tests";
  delete process.env.JOURNAL_PUBLIC_READ;
  delete process.env.NEXT_PUBLIC_DOB;
  delete process.env.NEXT_PUBLIC_LIFE_YEARS;
});

describe("life plan routes: auth", () => {
  it("401s every endpoint without a session", async () => {
    expect((await listAnchors()).status).toBe(401);
    expect((await createAnchor(req("/api/anchors", "POST", {}))).status).toBe(401);
    expect((await patchAnchor(req("/api/anchors/1", "PATCH", {}), ctx("1"))).status).toBe(401);
    expect((await deleteAnchor(req("/api/anchors/1", "DELETE"), ctx("1"))).status).toBe(401);
    expect((await getSettings()).status).toBe(401);
    expect((await putSettings(req("/api/life-settings", "PUT", {}))).status).toBe(401);
    expect((await listChapters()).status).toBe(401);
    expect((await createChapter(req("/api/chapters", "POST", {}))).status).toBe(401);
    expect((await patchChapter(req("/api/chapters/1", "PATCH", {}), ctx("1"))).status).toBe(401);
    expect((await deleteChapter(req("/api/chapters/1", "DELETE"), ctx("1"))).status).toBe(401);
    expect((await listRocks(req("/api/rocks", "GET"))).status).toBe(401);
    expect((await createRock(req("/api/rocks", "POST", {}))).status).toBe(401);
    expect((await patchRock(req("/api/rocks/1", "PATCH", {}), ctx("1"))).status).toBe(401);
    expect((await deleteRock(req("/api/rocks/1", "DELETE"), ctx("1"))).status).toBe(401);
    expect((await getRock(req("/api/rocks/1", "GET"), ctx("1"))).status).toBe(401);
    expect((await listAims()).status).toBe(401);
    expect((await createAim(req("/api/aims", "POST", {}))).status).toBe(401);
    expect((await getAim(req("/api/aims/1", "GET"), ctx("1"))).status).toBe(401);
    expect((await patchAim(req("/api/aims/1", "PATCH", {}), ctx("1"))).status).toBe(401);
    expect((await deleteAim(req("/api/aims/1", "DELETE"), ctx("1"))).status).toBe(401);
    expect(
      (await linkEntry(req("/api/entries/2026-11-29", "PATCH", { rock_id: 1 }), { params: Promise.resolve({ day: "2026-11-29" }) })).status
    ).toBe(401);
    expect(writes).toHaveLength(0);
  });

  it("403s a cross-origin write even with a session", async () => {
    await login();
    headerBag.set("origin", "https://evil.example");
    const res = await createAnchor(
      req("/api/anchors", "POST", { title: "x", date: "2040-01-01", kind: "fire" })
    );
    expect(res.status).toBe(403);
    expect(writes).toHaveLength(0);
  });
});

describe("life plan routes: validation and writes", () => {
  beforeEach(login);

  it("creates a valid anchor", async () => {
    rowResult = { data: { id: 1 }, error: null };
    const res = await createAnchor(
      req("/api/anchors", "POST", { title: " FIRE ", date: "2040-01-01", kind: "fire" })
    );
    expect(res.status).toBe(200);
    expect(writes[0]).toEqual({
      op: "insert",
      row: { title: "FIRE", date: "2040-01-01", kind: "fire", person: null },
    });
  });

  it("400s an invalid anchor before touching the DB", async () => {
    const res = await createAnchor(
      req("/api/anchors", "POST", { title: "x", date: "2040-13-01", kind: "fire" })
    );
    expect(res.status).toBe(400);
    expect(writes).toHaveLength(0);
  });

  it("400s a bad id and 404s a missing anchor", async () => {
    expect((await patchAnchor(req("/api/anchors/x", "PATCH", { title: "y" }), ctx("x"))).status).toBe(400);
    rowResult = { data: null, error: null };
    expect((await patchAnchor(req("/api/anchors/9", "PATCH", { title: "y" }), ctx("9"))).status).toBe(404);
  });

  it("resolves settings with fallbacks and validates PUT", async () => {
    rowResult = { data: { dob: null, life_years: null }, error: null };
    const got = await (await getSettings()).json();
    expect(got.life_years).toBe(108);
    expect(got.stored).toMatchObject({ dob: null, life_years: null });

    expect((await putSettings(req("/api/life-settings", "PUT", { life_years: 500 }))).status).toBe(400);
    expect(writes).toHaveLength(0);

    rowResult = { data: { dob: "1990-05-01", life_years: 90 }, error: null };
    const put = await putSettings(req("/api/life-settings", "PUT", { dob: "1990-05-01", life_years: 90 }));
    expect(put.status).toBe(200);
    expect(await put.json()).toMatchObject({ dob: "1990-05-01", life_years: 90 });
    expect(writes[0].op).toBe("upsert");
  });
});

describe("chapter routes", () => {
  beforeEach(login);

  it("creates a valid chapter and 400s an inverted one", async () => {
    rowResult = { data: { id: 1 }, error: null };
    const ok = await createChapter(
      req("/api/chapters", "POST", { title: "Early", start_date: "2000-01-01" })
    );
    expect(ok.status).toBe(200);
    expect(writes[0]).toEqual({
      op: "insert",
      row: { title: "Early", start_date: "2000-01-01", end_date: null, theme: null },
    });

    const bad = await createChapter(
      req("/api/chapters", "POST", { title: "x", start_date: "2001-01-01", end_date: "2000-01-01" })
    );
    expect(bad.status).toBe(400);
    expect(writes).toHaveLength(1);
  });

  it("rejects a PATCH that would invert the stored range", async () => {
    rowResult = { data: { start_date: "2010-01-01", end_date: null }, error: null };
    const res = await patchChapter(
      req("/api/chapters/1", "PATCH", { end_date: "2005-01-01" }),
      ctx("1")
    );
    expect(res.status).toBe(400);
    expect(writes).toHaveLength(0);
  });

  it("404s a PATCH to a missing chapter", async () => {
    rowResult = { data: null, error: null };
    const res = await patchChapter(req("/api/chapters/9", "PATCH", { title: "y" }), ctx("9"));
    expect(res.status).toBe(404);
  });
});

describe("rock routes", () => {
  beforeEach(login);

  it("lists with a window and normalises forecast_p", async () => {
    rowResult = { data: [{ id: 1, forecast_p: "0.250" }], error: null };
    const res = await listRocks(req("/api/rocks?from=2026-01-01&to=2026-12-31", "GET"));
    expect(res.status).toBe(200);
    expect((await res.json())[0].forecast_p).toBe(0.25);
    expect((await listRocks(req("/api/rocks?from=nope", "GET"))).status).toBe(400);
  });

  it("creates a valid rock and 400s an invalid one", async () => {
    rowResult = { data: { id: 1, forecast_p: null }, error: null };
    const ok = await createRock(
      req("/api/rocks", "POST", { title: "Lakes", start_date: "2027-05-01", end_date: "2027-05-03", tier: "misogi" })
    );
    expect(ok.status).toBe(200);
    expect(writes[0].op).toBe("insert");
    const bad = await createRock(req("/api/rocks", "POST", { title: "x", start_date: "2027-05-03", end_date: "2027-05-01" }));
    expect(bad.status).toBe(400);
    expect(writes).toHaveLength(1);
  });

  it("rejects a PATCH that would invert the stored range", async () => {
    rowResult = { data: { start_date: "2027-05-01", end_date: "2027-05-03" }, error: null };
    const res = await patchRock(req("/api/rocks/1", "PATCH", { end_date: "2027-04-01" }), ctx("1"));
    expect(res.status).toBe(400);
    expect(writes).toHaveLength(0);
  });
});

describe("phase 4 routes", () => {
  beforeEach(login);
  const dayCtx = (day: string) => ({ params: Promise.resolve({ day }) });

  it("turns a missing FK target into a 400, not a 500", async () => {
    rowResult = { data: null, error: { code: "23503", message: "fk" } };
    const aim = await createAim(req("/api/aims", "POST", { title: "x", chapter_id: 999 }));
    expect(aim.status).toBe(400);
    expect(await aim.json()).toEqual({ error: "unknown chapter" });

    const rock = await createRock(
      req("/api/rocks", "POST", { title: "x", start_date: "2027-01-01", end_date: "2027-01-01", aim_id: 999 })
    );
    expect(rock.status).toBe(400);

    const link = await linkEntry(req("/api/entries/2026-11-29", "PATCH", { rock_id: 999 }), dayCtx("2026-11-29"));
    expect(link.status).toBe(400);
  });

  it("links and unlinks an entry; validates the body; 404s with no entry", async () => {
    rowResult = { data: { day: "2026-11-29", rock_id: 3 }, error: null };
    const ok = await linkEntry(req("/api/entries/2026-11-29", "PATCH", { rock_id: 3 }), dayCtx("2026-11-29"));
    expect(ok.status).toBe(200);
    expect(writes[0]).toMatchObject({ op: "update", row: { rock_id: 3 } });

    rowResult = { data: { day: "2026-11-29", rock_id: null }, error: null };
    expect((await linkEntry(req("/api/entries/2026-11-29", "PATCH", { rock_id: null }), dayCtx("2026-11-29"))).status).toBe(200);

    expect((await linkEntry(req("/api/entries/2026-11-29", "PATCH", {}), dayCtx("2026-11-29"))).status).toBe(400);
    expect((await linkEntry(req("/api/entries/2026-11-29", "PATCH", { rock_id: "x" }), dayCtx("2026-11-29"))).status).toBe(400);
    expect((await linkEntry(req("/api/entries/nope", "PATCH", { rock_id: 1 }), dayCtx("nope"))).status).toBe(400);

    rowResult = { data: null, error: null };
    expect((await linkEntry(req("/api/entries/2026-11-29", "PATCH", { rock_id: 1 }), dayCtx("2026-11-29"))).status).toBe(404);
  });

  it("404s a missing rock or aim detail", async () => {
    rowResult = { data: null, error: null };
    expect((await getRock(req("/api/rocks/5", "GET"), ctx("5"))).status).toBe(404);
    expect((await getAim(req("/api/aims/5", "GET"), ctx("5"))).status).toBe(404);
  });
});

describe("phase 5: forecasts", () => {
  beforeEach(login);

  it("refuses to change a forecast once the rock has resolved", async () => {
    rowResult = { data: { start_date: "2026-05-01", end_date: "2026-05-02", status: "done", forecast_p: "0.700" }, error: null };
    const res = await patchRock(req("/api/rocks/1", "PATCH", { forecast_p: 0.4 }), ctx("1"));
    expect(res.status).toBe(409);
    expect(writes).toHaveLength(0);
  });

  it("stamps resolved_at when a rock resolves and clears it when reopened", async () => {
    rowResult = { data: { id: 1, start_date: "2026-05-01", end_date: "2026-05-02", status: "planned", forecast_p: null }, error: null };
    expect((await patchRock(req("/api/rocks/1", "PATCH", { status: "done" }), ctx("1"))).status).toBe(200);
    expect((writes[0].row as Record<string, unknown>).resolved_at).toEqual(expect.any(String));

    writes.length = 0;
    rowResult = { data: { id: 1, start_date: "2026-05-01", end_date: "2026-05-02", status: "done", forecast_p: null }, error: null };
    expect((await patchRock(req("/api/rocks/1", "PATCH", { status: "planned" }), ctx("1"))).status).toBe(200);
    expect((writes[0].row as Record<string, unknown>).resolved_at).toBeNull();
  });

  it("validates forecasts and locks resolved aims too", async () => {
    expect((await createRock(req("/api/rocks", "POST", { title: "x", start_date: "2027-01-01", end_date: "2027-01-01", forecast_p: 2 }))).status).toBe(400);
    rowResult = { data: { status: "dropped", forecast_p: 0.5 }, error: null };
    expect((await patchAim(req("/api/aims/1", "PATCH", { forecast_p: 0.9 }), ctx("1"))).status).toBe(409);
    rowResult = { data: { id: 1, status: "open", forecast_p: 0.5 }, error: null };
    expect((await patchAim(req("/api/aims/1", "PATCH", { forecast_p: 0.9, status: "done" }), ctx("1"))).status).toBe(200);
    expect(writes.at(-1)!.row).toMatchObject({ forecast_p: 0.9, status: "done", resolved_at: expect.any(String) });
  });
});
