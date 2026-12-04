import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError, apiRequest, validationMessages } from "./client";

vi.mock("@/lib/env", () => ({
  getApiUrl: () => "http://api.test",
  getSupabaseConfig: () => ({ url: "http://supabase.test", anonKey: "anon" }),
  getSupabaseUrl: () => "http://supabase.test",
}));

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
});

describe("apiRequest", () => {
  it("envia token, método e corpo e devolve JSON", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await apiRequest<{ ok: boolean }>("/me", {
      token: "token",
      method: "PATCH",
      body: { full_name: "Ana" },
    });

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/api/v1/me",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ full_name: "Ana" }),
        headers: expect.objectContaining({
          Authorization: "Bearer token",
          "Content-Type": "application/json",
        }),
      }),
    );
  });

  it("não envia corpo em GET", async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));

    await apiRequest("/me", { token: "token" });

    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/api/v1/me",
      expect.objectContaining({ method: "GET", body: undefined }),
    );
  });

  it("devolve undefined em 204", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(
      apiRequest("/organizations/1/invites/2", { token: "t", method: "DELETE" }),
    ).resolves.toBeUndefined();
  });

  it("converte o envelope de erro em ApiError", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "validation_error",
            message: "Dados inválidos.",
            details: [{ field: "email", message: "Informe um e-mail válido." }],
          },
        }),
        { status: 422 },
      ),
    );

    const error = await apiRequest("/me", { token: "t" }).catch((caught) => caught);

    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 422,
      code: "validation_error",
      message: "Dados inválidos.",
    });
    expect(validationMessages(error)).toEqual(["Informe um e-mail válido."]);
  });

  it("usa mensagem padrão quando a resposta não tem JSON", async () => {
    fetchMock.mockResolvedValue(new Response("erro", { status: 500 }));

    const error = await apiRequest("/me", { token: "t" }).catch((caught) => caught);

    expect(error).toMatchObject({
      status: 500,
      code: "unknown_error",
      message: "Não foi possível concluir a solicitação.",
    });
    expect(validationMessages(error)).toEqual([]);
  });

  it("ignora details que não são lista", () => {
    expect(validationMessages(new ApiError(400, "bad", "Erro", { field: "x" }))).toEqual([]);
    expect(validationMessages(new Error("boom"))).toEqual([]);
  });
});
