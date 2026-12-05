import { beforeEach, describe, expect, it, vi } from "vitest";

import { ApiError } from "./client";
import { downloadFromBrowser } from "./download";

const mocks = vi.hoisted(() => ({
  getSession: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { getSession: mocks.getSession } }),
}));

vi.mock("@/lib/env", () => ({
  getApiUrl: () => "http://api.test",
}));

const fetchMock = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal("fetch", fetchMock);
  vi.stubGlobal("URL", {
    ...URL,
    createObjectURL: vi.fn(() => "blob:demo"),
    revokeObjectURL: vi.fn(),
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  mocks.getSession.mockResolvedValue({
    data: { session: { access_token: "token" } },
  });
});

describe("downloadFromBrowser", () => {
  it("baixa o arquivo usando o nome do Content-Disposition", async () => {
    fetchMock.mockResolvedValue(
      new Response(new Blob(["PK"]), {
        status: 200,
        headers: { "Content-Disposition": 'attachment; filename="laudo-abc.docx"' },
      }),
    );

    const filename = await downloadFromBrowser("/documents/1/export?format=docx", "fallback.docx");

    expect(filename).toBe("laudo-abc.docx");
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/api/v1/documents/1/export?format=docx",
      expect.objectContaining({
        method: "POST",
        headers: { Authorization: "Bearer token" },
        cache: "no-store",
      }),
    );
    expect(URL.createObjectURL).toHaveBeenCalled();
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:demo");
  });

  it("usa o nome reserva quando o header não existe", async () => {
    fetchMock.mockResolvedValue(new Response(new Blob(["PK"]), { status: 200 }));

    await expect(
      downloadFromBrowser("/documents/1/export?format=docx", "fallback.docx"),
    ).resolves.toBe("fallback.docx");
  });

  it("falha sem sessão", async () => {
    mocks.getSession.mockResolvedValue({ data: { session: null } });

    await expect(downloadFromBrowser("/documents/1/export", "fallback.docx")).rejects.toThrow(
      "Sessão expirada. Entre novamente.",
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("traduz erro JSON da API", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          error: { code: "pdf_unavailable", message: "PDF indisponível." },
        }),
        { status: 503, headers: { "Content-Type": "application/json" } },
      ),
    );

    await expect(downloadFromBrowser("/documents/1/export", "fallback.pdf")).rejects.toEqual(
      new ApiError(503, "pdf_unavailable", "PDF indisponível."),
    );
  });

  it("usa mensagem padrão quando o erro não tem JSON", async () => {
    fetchMock.mockResolvedValue(new Response("erro", { status: 500 }));

    await expect(downloadFromBrowser("/documents/1/export", "fallback.pdf")).rejects.toEqual(
      new ApiError(500, "download_failed", "Não foi possível gerar o arquivo."),
    );
  });
});
