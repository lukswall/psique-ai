import { beforeEach, describe, expect, it, vi } from "vitest";

import { createClient, resetBrowserClientForTests } from "./client";

const mocks = vi.hoisted(() => ({
  createBrowserClient: vi.fn(() => ({ id: "client" })),
}));

vi.mock("@supabase/ssr", () => ({
  createBrowserClient: mocks.createBrowserClient,
}));

vi.mock("@/lib/env", () => ({
  getSupabaseConfig: () => ({ url: "http://supabase.test", anonKey: "anon" }),
}));

beforeEach(() => {
  resetBrowserClientForTests();
  mocks.createBrowserClient.mockClear();
});

describe("createClient", () => {
  it("cria um único cliente no navegador", () => {
    const first = createClient();
    const second = createClient();

    expect(first).toBe(second);
    expect(mocks.createBrowserClient).toHaveBeenCalledTimes(1);
    expect(mocks.createBrowserClient).toHaveBeenCalledWith("http://supabase.test", "anon");
  });
});
