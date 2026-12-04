import { afterEach, describe, expect, it, vi } from "vitest";

describe("env", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("lê a URL da API com fallback local", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "");
    const { getApiUrl } = await import("./env");
    expect(getApiUrl()).toBe("http://localhost:8000");
  });

  it("remove barra final da URL da API", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "https://api.exemplo.com/");
    const { getApiUrl } = await import("./env");
    expect(getApiUrl()).toBe("https://api.exemplo.com");
  });

  it("falha quando o Supabase não está configurado", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");
    const { getSupabaseConfig } = await import("./env");
    expect(() => getSupabaseConfig()).toThrow("Supabase não configurado");
  });

  it("devolve a configuração quando presente", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://projeto.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "publishable");
    const { getSupabaseConfig, getSupabaseUrl } = await import("./env");
    expect(getSupabaseConfig()).toEqual({
      url: "https://projeto.supabase.co",
      anonKey: "publishable",
    });
    expect(getSupabaseUrl()).toBe("https://projeto.supabase.co");
  });
});
