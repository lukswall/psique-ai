"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import type { EmailOtpType } from "@supabase/supabase-js";

import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { safeNextPath } from "@/lib/auth/routes";
import { createClient } from "@/lib/supabase/client";

const OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

export default function AuthCallbackPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  useEffect(() => {
    if (started.current) {
      return;
    }
    started.current = true;

    async function completeSignIn() {
      const supabase = createClient();
      const search = new URLSearchParams(window.location.search);
      const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
      const nextPath = safeNextPath(search.get("next"));

      // Remove tokens e código de uso único da barra de endereço/histórico.
      window.history.replaceState(null, "", window.location.pathname);

      if (search.get("error")) {
        setError("O link de acesso foi recusado ou expirou.");
        return;
      }

      const code = search.get("code");
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
        if (exchangeError) {
          setError("Não foi possível confirmar o acesso. Solicite um novo link.");
          return;
        }
      } else {
        const tokenHash = search.get("token_hash");
        const type = search.get("type") as EmailOtpType | null;
        const accessToken = hash.get("access_token");
        const refreshToken = hash.get("refresh_token");

        if (tokenHash && type && OTP_TYPES.has(type)) {
          const { error: otpError } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type,
          });
          if (otpError) {
            setError("O link de acesso expirou ou é inválido.");
            return;
          }
        } else if (accessToken && refreshToken) {
          const { error: sessionError } = await supabase.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (sessionError) {
            setError("Não foi possível iniciar a sessão. Solicite um novo link.");
            return;
          }
        }
      }

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError("Link inválido ou expirado. Solicite um novo acesso.");
        return;
      }

      router.replace(nextPath);
      router.refresh();
    }

    completeSignIn().catch(() => {
      setError("Não foi possível concluir o acesso. Tente novamente.");
    });
  }, [router]);

  return (
    <div className="space-y-6 text-center">
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">Confirmando seu acesso</h1>
        <p className="text-sm text-muted-foreground">
          Aguarde enquanto validamos o link e preparamos sua sessão.
        </p>
      </div>

      {error ? (
        <div className="space-y-4 text-left">
          <Alert tone="error">{error}</Alert>
          <Button asChild className="w-full">
            <Link href="/login">Voltar para entrar</Link>
          </Button>
        </div>
      ) : (
        <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
          <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          <span role="status">Validando link...</span>
        </div>
      )}
    </div>
  );
}
