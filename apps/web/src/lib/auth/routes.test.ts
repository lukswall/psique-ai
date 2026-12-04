import { describe, expect, it } from "vitest";

import { isAuthPath, isProtectedPath, loginPath, safeNextPath } from "./routes";

describe("auth routes", () => {
  it("protege /app e /onboarding e suas subrotas", () => {
    expect(isProtectedPath("/app")).toBe(true);
    expect(isProtectedPath("/app/invites")).toBe(true);
    expect(isProtectedPath("/onboarding")).toBe(true);
    expect(isProtectedPath("/login")).toBe(false);
    expect(isProtectedPath("/appointment")).toBe(false);
  });

  it("identifica rotas de autenticação", () => {
    expect(isAuthPath("/login")).toBe(true);
    expect(isAuthPath("/signup")).toBe(true);
    expect(isAuthPath("/forgot-password")).toBe(true);
    expect(isAuthPath("/reset-password")).toBe(false);
  });

  it("aceita apenas caminhos internos seguros", () => {
    expect(safeNextPath("/app/invites")).toBe("/app/invites");
    expect(safeNextPath("/reset-password")).toBe("/reset-password");
    expect(safeNextPath("https://evil.example")).toBe("/app");
    expect(safeNextPath("//evil.example")).toBe("/app");
    expect(safeNextPath("/\\evil")).toBe("/app");
    expect(safeNextPath("/login")).toBe("/app");
    expect(safeNextPath(null)).toBe("/app");
    expect(safeNextPath("", "/onboarding")).toBe("/onboarding");
  });

  it("monta o link de login com destino codificado", () => {
    expect(loginPath()).toBe("/login");
    expect(loginPath("/app/invites?tab=1")).toBe("/login?next=%2Fapp%2Finvites%3Ftab%3D1");
  });
});
