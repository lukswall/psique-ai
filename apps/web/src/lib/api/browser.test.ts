import { beforeEach, describe, expect, it, vi } from "vitest";

import { apiFromBrowser } from "./browser";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
  apiRequest: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { getSession: mocks.getSession } }),
}));

vi.mock("@/lib/api/client", () => ({
  apiRequest: mocks.apiRequest,
}));

beforeEach(() => {
  mocks.getSession.mockReset();
  mocks.apiRequest.mockReset();
});

describe("apiFromBrowser", () => {
  it("usa o access token da sessão", async () => {
    mocks.getSession.mockResolvedValue({
      data: { session: { access_token: "token" } },
    });
    mocks.apiRequest.mockResolvedValue({ id: "1" });

    await expect(apiFromBrowser("/me")).resolves.toEqual({ id: "1" });
    expect(mocks.apiRequest).toHaveBeenCalledWith("/me", { token: "token" });
  });

  it("repassa opções e falha sem sessão", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: { access_token: "token" } } });
    mocks.apiRequest.mockResolvedValue(undefined);

    await apiFromBrowser("/me", { method: "PATCH", body: { full_name: "Ana" } });
    expect(mocks.apiRequest).toHaveBeenCalledWith("/me", {
      method: "PATCH",
      body: { full_name: "Ana" },
      token: "token",
    });

    mocks.getSession.mockResolvedValue({ data: { session: null } });
    await expect(apiFromBrowser("/me")).rejects.toThrow("Sessão expirada. Entre novamente.");
  });
});
