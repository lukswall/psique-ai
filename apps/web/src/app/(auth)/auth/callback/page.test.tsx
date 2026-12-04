import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AuthCallbackPage from "./page";

const mocks = vi.hoisted(() => ({
  replace: vi.fn(),
  refresh: vi.fn(),
  exchangeCodeForSession: vi.fn(),
  verifyOtp: vi.fn(),
  setSession: vi.fn(),
  getUser: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, refresh: mocks.refresh }),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      exchangeCodeForSession: mocks.exchangeCodeForSession,
      verifyOtp: mocks.verifyOtp,
      setSession: mocks.setSession,
      getUser: mocks.getUser,
    },
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({ data: { user: { id: "user-1" } } });
  mocks.exchangeCodeForSession.mockResolvedValue({ error: null });
  mocks.verifyOtp.mockResolvedValue({ error: null });
  mocks.setSession.mockResolvedValue({ error: null });
});

afterEach(() => {
  window.history.replaceState({}, "", "/");
});

describe("AuthCallbackPage", () => {
  it("troca o código pela sessão e redireciona", async () => {
    window.history.replaceState({}, "", "/auth/callback?code=abc&next=/app/invites");
    render(<AuthCallbackPage />);

    await waitFor(() => {
      expect(mocks.exchangeCodeForSession).toHaveBeenCalledWith("abc");
    });
    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith("/app/invites");
    });
    expect(mocks.refresh).toHaveBeenCalled();
    expect(window.location.search).toBe("");
  });

  it("aceita token_hash de convite", async () => {
    window.history.replaceState({}, "", "/auth/callback?token_hash=hash&type=invite");
    render(<AuthCallbackPage />);

    await waitFor(() => {
      expect(mocks.verifyOtp).toHaveBeenCalledWith({ token_hash: "hash", type: "invite" });
    });
    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith("/app");
    });
  });

  it("aceita tokens no hash e limpa a URL", async () => {
    window.history.replaceState({}, "", "/auth/callback#access_token=a&refresh_token=b");
    render(<AuthCallbackPage />);

    await waitFor(() => {
      expect(mocks.setSession).toHaveBeenCalledWith({
        access_token: "a",
        refresh_token: "b",
      });
    });
    await waitFor(() => {
      expect(mocks.replace).toHaveBeenCalledWith("/app");
    });
    expect(window.location.hash).toBe("");
  });

  it("mostra erro quando o provedor recusa o link", async () => {
    window.history.replaceState({}, "", "/auth/callback?error=access_denied");
    render(<AuthCallbackPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "O link de acesso foi recusado ou expirou.",
    );
    expect(mocks.replace).not.toHaveBeenCalled();
  });

  it("mostra erro quando a troca do código falha", async () => {
    mocks.exchangeCodeForSession.mockResolvedValue({ error: { message: "expired" } });
    window.history.replaceState({}, "", "/auth/callback?code=abc");
    render(<AuthCallbackPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível confirmar o acesso.",
    );
  });

  it("mostra erro quando não há usuário após o processamento", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    window.history.replaceState({}, "", "/auth/callback?code=abc");
    render(<AuthCallbackPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Link inválido ou expirado.");
  });

  it("mostra erro quando a sessão do hash falha", async () => {
    mocks.setSession.mockResolvedValue({ error: { message: "invalid" } });
    window.history.replaceState({}, "", "/auth/callback#access_token=a&refresh_token=b");
    render(<AuthCallbackPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível iniciar a sessão.",
    );
  });
});
