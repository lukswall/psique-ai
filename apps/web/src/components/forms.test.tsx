import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { AcceptInviteButton } from "@/components/app/accept-invite-button";
import { AppNav } from "@/components/app/app-nav";
import { InviteForm } from "@/components/app/invite-form";
import { MemberActions } from "@/components/app/member-actions";
import { OrganizationForm } from "@/components/app/organization-form";
import { OrganizationSwitcher } from "@/components/app/organization-switcher";
import { RevokeInviteButton } from "@/components/app/revoke-invite-button";
import { SignOutButton } from "@/components/app/sign-out-button";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { LoginForm } from "@/components/auth/login-form";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { SignupForm } from "@/components/auth/signup-form";
import { OnboardingForm } from "@/components/onboarding/onboarding-form";
import { ApiError } from "@/lib/api/client";
import type { Invite, Member, MembershipSummary } from "@/lib/api/types";

const mocks = vi.hoisted(() => ({
  router: { push: vi.fn(), replace: vi.fn(), refresh: vi.fn() },
  pathname: { value: "/app" },
  supabase: {
    auth: {
      signInWithPassword: vi.fn(),
      signUp: vi.fn(),
      resetPasswordForEmail: vi.fn(),
      updateUser: vi.fn(),
      signOut: vi.fn(),
    },
  },
  apiFromBrowser: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => mocks.router,
  usePathname: () => mocks.pathname.value,
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => mocks.supabase,
}));

vi.mock("@/lib/api/browser", () => ({
  apiFromBrowser: mocks.apiFromBrowser,
}));

const member: Member = {
  user_id: "user-2",
  email: "bia@example.com",
  full_name: "Bia Lima",
  role: "psychologist",
  status: "active",
  crp_number: "12345",
  crp_uf: "SP",
};

const invite: Invite = {
  id: "invite-1",
  email: "bia@example.com",
  role: "psychologist",
  expires_at: "2026-12-10T12:00:00Z",
  created_at: "2026-12-03T12:00:00Z",
  invite_url: "https://example.com/invite",
  email_sent: false,
  existing_user: false,
};

const memberships: MembershipSummary[] = [
  {
    organization_id: "org-1",
    organization_name: "Clínica Aurora",
    organization_slug: "clinica-aurora",
    role: "owner",
    status: "active",
  },
  {
    organization_id: "org-2",
    organization_name: "Clínica Horizonte",
    organization_slug: "clinica-horizonte",
    role: "psychologist",
    status: "active",
  },
];

beforeEach(() => {
  vi.clearAllMocks();
  mocks.pathname.value = "/app";
  Object.defineProperty(navigator, "clipboard", {
    configurable: true,
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
  vi.spyOn(window, "confirm").mockReturnValue(true);
});

async function fillLogin(user: ReturnType<typeof userEvent.setup>) {
  await user.type(screen.getByLabelText("E-mail"), "ana@example.com");
  await user.type(screen.getByLabelText("Senha"), "senha-segura");
}

describe("LoginForm", () => {
  it("valida e-mail antes de autenticar", async () => {
    const user = userEvent.setup();
    render(<LoginForm nextPath="/app" />);

    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(screen.getByText("Informe seu e-mail.")).toBeInTheDocument();
    expect(mocks.supabase.auth.signInWithPassword).not.toHaveBeenCalled();
  });

  it("mostra erro traduzido quando as credenciais são inválidas", async () => {
    mocks.supabase.auth.signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });
    const user = userEvent.setup();
    render(<LoginForm nextPath="/app" />);

    await fillLogin(user);
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("E-mail ou senha incorretos.");
  });

  it("redireciona para o destino seguro após entrar", async () => {
    mocks.supabase.auth.signInWithPassword.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    render(<LoginForm nextPath="/app/invites" />);

    await fillLogin(user);
    await user.click(screen.getByRole("button", { name: "Entrar" }));

    await waitFor(() => {
      expect(mocks.router.replace).toHaveBeenCalledWith("/app/invites");
    });
    expect(mocks.router.refresh).toHaveBeenCalled();
  });
});

describe("SignupForm", () => {
  it("valida os campos antes de criar a conta", async () => {
    const user = userEvent.setup();
    render(<SignupForm />);

    await user.type(screen.getByLabelText("Nome completo"), "A");
    await user.type(screen.getByLabelText("E-mail"), "invalido");
    await user.type(screen.getByLabelText("Senha"), "curta");
    await user.type(screen.getByLabelText("Confirmar senha"), "outra");
    await user.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(screen.getByText("Informe seu nome completo.")).toBeInTheDocument();
    expect(screen.getByText("Informe um e-mail válido.")).toBeInTheDocument();
    expect(screen.getByText("A senha deve ter pelo menos 8 caracteres.")).toBeInTheDocument();
    expect(screen.getByText("As senhas não coincidem.")).toBeInTheDocument();
    expect(mocks.supabase.auth.signUp).not.toHaveBeenCalled();
  });

  it("pede confirmação de e-mail quando não há sessão imediata", async () => {
    mocks.supabase.auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    const user = userEvent.setup();
    render(<SignupForm />);

    await user.type(screen.getByLabelText("Nome completo"), "Ana Souza");
    await user.type(screen.getByLabelText("E-mail"), "ana@example.com");
    await user.type(screen.getByLabelText("Senha"), "senha-segura");
    await user.type(screen.getByLabelText("Confirmar senha"), "senha-segura");
    await user.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(await screen.findByRole("heading", { name: "Confira seu e-mail" })).toBeInTheDocument();
    expect(mocks.supabase.auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "ana@example.com",
        password: "senha-segura",
        options: expect.objectContaining({
          data: { full_name: "Ana Souza" },
          emailRedirectTo: "http://localhost:3000/auth/callback?next=/app",
        }),
      }),
    );
  });

  it("segue para o onboarding quando a sessão é criada na hora", async () => {
    mocks.supabase.auth.signUp.mockResolvedValue({
      data: { session: { access_token: "token" } },
      error: null,
    });
    const user = userEvent.setup();
    render(<SignupForm />);

    await user.type(screen.getByLabelText("Nome completo"), "Ana Souza");
    await user.type(screen.getByLabelText("E-mail"), "ana@example.com");
    await user.type(screen.getByLabelText("Senha"), "senha-segura");
    await user.type(screen.getByLabelText("Confirmar senha"), "senha-segura");
    await user.click(screen.getByRole("button", { name: "Criar conta" }));

    await waitFor(() => {
      expect(mocks.router.replace).toHaveBeenCalledWith("/onboarding");
    });
  });

  it("mostra erro de conta existente", async () => {
    mocks.supabase.auth.signUp.mockResolvedValue({
      data: { session: null },
      error: { message: "User already registered" },
    });
    const user = userEvent.setup();
    render(<SignupForm />);

    await user.type(screen.getByLabelText("Nome completo"), "Ana Souza");
    await user.type(screen.getByLabelText("E-mail"), "ana@example.com");
    await user.type(screen.getByLabelText("Senha"), "senha-segura");
    await user.type(screen.getByLabelText("Confirmar senha"), "senha-segura");
    await user.click(screen.getByRole("button", { name: "Criar conta" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Já existe uma conta com este e-mail.",
    );
  });
});

describe("ForgotPasswordForm", () => {
  it("valida o e-mail", async () => {
    const user = userEvent.setup();
    render(<ForgotPasswordForm />);

    await user.click(screen.getByRole("button", { name: "Enviar link" }));

    expect(screen.getByText("Informe seu e-mail.")).toBeInTheDocument();
    expect(mocks.supabase.auth.resetPasswordForEmail).not.toHaveBeenCalled();
  });

  it("confirma o envio sem revelar se a conta existe", async () => {
    mocks.supabase.auth.resetPasswordForEmail.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    render(<ForgotPasswordForm />);

    await user.type(screen.getByLabelText("E-mail"), "ana@example.com");
    await user.click(screen.getByRole("button", { name: "Enviar link" }));

    expect(
      await screen.findByRole("heading", { name: "Verifique seu e-mail" }),
    ).toBeInTheDocument();
    expect(mocks.supabase.auth.resetPasswordForEmail).toHaveBeenCalledWith("ana@example.com", {
      redirectTo: "http://localhost:3000/auth/callback?next=/reset-password",
    });
  });

  it("mostra erro do provedor", async () => {
    mocks.supabase.auth.resetPasswordForEmail.mockResolvedValue({
      error: { message: "Email rate limit exceeded" },
    });
    const user = userEvent.setup();
    render(<ForgotPasswordForm />);

    await user.type(screen.getByLabelText("E-mail"), "ana@example.com");
    await user.click(screen.getByRole("button", { name: "Enviar link" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Muitas tentativas.");
  });
});

describe("ResetPasswordForm", () => {
  it("valida senha e confirmação", async () => {
    const user = userEvent.setup();
    render(<ResetPasswordForm />);

    await user.type(screen.getByLabelText("Nova senha"), "curta");
    await user.type(screen.getByLabelText("Confirmar nova senha"), "outra");
    await user.click(screen.getByRole("button", { name: "Atualizar senha" }));

    expect(screen.getByText("A senha deve ter pelo menos 8 caracteres.")).toBeInTheDocument();
    expect(screen.getByText("As senhas não coincidem.")).toBeInTheDocument();
    expect(mocks.supabase.auth.updateUser).not.toHaveBeenCalled();
  });

  it("atualiza a senha e confirma", async () => {
    mocks.supabase.auth.updateUser.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    render(<ResetPasswordForm />);

    await user.type(screen.getByLabelText("Nova senha"), "senha-nova-123");
    await user.type(screen.getByLabelText("Confirmar nova senha"), "senha-nova-123");
    await user.click(screen.getByRole("button", { name: "Atualizar senha" }));

    expect(await screen.findByRole("heading", { name: "Senha atualizada" })).toBeInTheDocument();
    expect(mocks.supabase.auth.updateUser).toHaveBeenCalledWith({ password: "senha-nova-123" });
  });

  it("mostra erro de link expirado", async () => {
    mocks.supabase.auth.updateUser.mockResolvedValue({
      error: { message: "Token has expired or is invalid" },
    });
    const user = userEvent.setup();
    render(<ResetPasswordForm />);

    await user.type(screen.getByLabelText("Nova senha"), "senha-nova-123");
    await user.type(screen.getByLabelText("Confirmar nova senha"), "senha-nova-123");
    await user.click(screen.getByRole("button", { name: "Atualizar senha" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("O link expirou ou é inválido.");
  });
});

describe("OnboardingForm", () => {
  it("exige organização e CRP válidos", async () => {
    const user = userEvent.setup();
    render(<OnboardingForm defaultFullName="Ana Souza" email="ana@example.com" />);

    await user.click(screen.getByRole("button", { name: "Criar organização" }));

    expect(screen.getByText("Informe o nome da organização.")).toBeInTheDocument();
    expect(screen.getByText("Informe o número do CRP.")).toBeInTheDocument();
    expect(mocks.apiFromBrowser).not.toHaveBeenCalled();
  });

  it("atualiza o perfil e cria a organização", async () => {
    mocks.apiFromBrowser.mockImplementation((path: string) => {
      if (path === "/me") {
        return Promise.resolve({ id: "user-1" });
      }
      return Promise.resolve({ id: "org-1", name: "Clínica Aurora" });
    });
    const user = userEvent.setup();
    render(<OnboardingForm defaultFullName="Ana Souza" email="ana@example.com" />);

    await user.type(screen.getByLabelText("Nome da organização"), "Clínica Aurora");
    await user.type(screen.getByLabelText("Número do CRP"), "12345");
    await user.selectOptions(screen.getByLabelText("UF"), "SP");
    await user.click(screen.getByRole("button", { name: "Criar organização" }));

    await waitFor(() => {
      expect(mocks.router.replace).toHaveBeenCalledWith("/app");
    });
    expect(mocks.apiFromBrowser).toHaveBeenNthCalledWith(1, "/me", {
      method: "PATCH",
      body: { full_name: "Ana Souza", crp_number: "12345", crp_uf: "SP" },
    });
    expect(mocks.apiFromBrowser).toHaveBeenNthCalledWith(2, "/organizations", {
      method: "POST",
      body: { name: "Clínica Aurora", crp_number: "12345", crp_uf: "SP" },
    });
  });

  it("mostra a mensagem de validação da API", async () => {
    mocks.apiFromBrowser.mockRejectedValue(
      new ApiError(422, "validation_error", "Dados inválidos.", [
        { field: "crp_number", message: "O CRP deve ter de 4 a 6 dígitos." },
      ]),
    );
    const user = userEvent.setup();
    render(<OnboardingForm defaultFullName="Ana Souza" email="ana@example.com" />);

    await user.type(screen.getByLabelText("Nome da organização"), "Clínica Aurora");
    await user.type(screen.getByLabelText("Número do CRP"), "12345");
    await user.selectOptions(screen.getByLabelText("UF"), "SP");
    await user.click(screen.getByRole("button", { name: "Criar organização" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("O CRP deve ter de 4 a 6 dígitos.");
  });

  it("mostra erro inesperado sem detalhes", async () => {
    mocks.apiFromBrowser.mockRejectedValue(new Error("Falha de rede"));
    const user = userEvent.setup();
    render(<OnboardingForm defaultFullName="Ana Souza" email="ana@example.com" />);

    await user.type(screen.getByLabelText("Nome da organização"), "Clínica Aurora");
    await user.type(screen.getByLabelText("Número do CRP"), "12345");
    await user.selectOptions(screen.getByLabelText("UF"), "SP");
    await user.click(screen.getByRole("button", { name: "Criar organização" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha de rede");
  });
});

describe("InviteForm", () => {
  it("valida o e-mail do convidado", async () => {
    const user = userEvent.setup();
    render(<InviteForm organizationId="org-1" />);

    await user.click(screen.getByRole("button", { name: "Criar convite" }));

    expect(screen.getByText("Informe seu e-mail.")).toBeInTheDocument();
    expect(mocks.apiFromBrowser).not.toHaveBeenCalled();
  });

  it("cria convite e permite copiar o link", async () => {
    mocks.apiFromBrowser.mockResolvedValue(invite);
    const user = userEvent.setup();
    render(<InviteForm organizationId="org-1" />);

    await user.type(screen.getByLabelText("E-mail do convidado"), "bia@example.com");
    await user.selectOptions(screen.getByLabelText("Papel"), "admin");
    await user.click(screen.getByRole("button", { name: "Criar convite" }));

    expect(await screen.findByText(/Convite registrado para bia@example.com/)).toBeInTheDocument();
    expect(mocks.apiFromBrowser).toHaveBeenCalledWith("/organizations/org-1/invites", {
      method: "POST",
      body: { email: "bia@example.com", role: "admin" },
    });
    expect(screen.getByLabelText("Link do convite")).toHaveValue("https://example.com/invite");

    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    await user.click(screen.getByRole("button", { name: "Copiar" }));
    expect(writeText).toHaveBeenCalledWith("https://example.com/invite");
    expect(screen.getByRole("button", { name: "Copiado" })).toBeInTheDocument();
  });

  it("explica convite para usuário existente", async () => {
    mocks.apiFromBrowser.mockResolvedValue({
      ...invite,
      existing_user: true,
      invite_url: null,
    });
    const user = userEvent.setup();
    render(<InviteForm organizationId="org-1" />);

    await user.type(screen.getByLabelText("E-mail do convidado"), "bia@example.com");
    await user.click(screen.getByRole("button", { name: "Criar convite" }));

    expect(await screen.findByText(/já tem conta no Psique AI/)).toBeInTheDocument();
  });

  it("explica quando o envio de e-mail não está configurado", async () => {
    mocks.apiFromBrowser.mockResolvedValue({ ...invite, invite_url: null });
    const user = userEvent.setup();
    render(<InviteForm organizationId="org-1" />);

    await user.type(screen.getByLabelText("E-mail do convidado"), "bia@example.com");
    await user.click(screen.getByRole("button", { name: "Criar convite" }));

    expect(
      await screen.findByText(/o envio de e-mail não está configurado neste ambiente/),
    ).toBeInTheDocument();
  });

  it("mostra erro ao criar convite", async () => {
    mocks.apiFromBrowser.mockRejectedValue(
      new ApiError(409, "conflict", "Já existe um convite pendente para este e-mail."),
    );
    const user = userEvent.setup();
    render(<InviteForm organizationId="org-1" />);

    await user.type(screen.getByLabelText("E-mail do convidado"), "bia@example.com");
    await user.click(screen.getByRole("button", { name: "Criar convite" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Já existe um convite pendente para este e-mail.",
    );
  });
});

describe("OrganizationForm", () => {
  it("valida o nome", async () => {
    const user = userEvent.setup();
    render(<OrganizationForm organizationId="org-1" defaultName="A" />);

    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(
      screen.getByText("O nome da organização deve ter pelo menos 2 caracteres."),
    ).toBeInTheDocument();
    expect(mocks.apiFromBrowser).not.toHaveBeenCalled();
  });

  it("salva o novo nome", async () => {
    mocks.apiFromBrowser.mockResolvedValue({ id: "org-1", name: "Clínica Aurora" });
    const user = userEvent.setup();
    render(<OrganizationForm organizationId="org-1" defaultName="Clínica Antiga" />);

    await user.clear(screen.getByLabelText("Nome da organização"));
    await user.type(screen.getByLabelText("Nome da organização"), "Clínica Aurora");
    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(await screen.findByText("Nome da organização atualizado.")).toBeInTheDocument();
    expect(mocks.apiFromBrowser).toHaveBeenCalledWith("/organizations/org-1", {
      method: "PATCH",
      body: { name: "Clínica Aurora" },
    });
    expect(mocks.router.refresh).toHaveBeenCalled();
  });

  it("mostra erro ao salvar", async () => {
    mocks.apiFromBrowser.mockRejectedValue(
      new ApiError(403, "forbidden", "Apenas administradores podem executar esta ação."),
    );
    const user = userEvent.setup();
    render(<OrganizationForm organizationId="org-1" defaultName="Clínica Aurora" />);

    await user.click(screen.getByRole("button", { name: "Salvar alterações" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Apenas administradores podem executar esta ação.",
    );
  });
});

describe("MemberActions", () => {
  it("não renderiza ações para owner ou para o próprio usuário", () => {
    const { container, rerender } = render(
      <MemberActions
        organizationId="org-1"
        member={{ ...member, role: "owner" }}
        currentUserId="user-1"
      />,
    );
    expect(container).toBeEmptyDOMElement();

    rerender(
      <MemberActions organizationId="org-1" member={member} currentUserId={member.user_id} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("altera o papel do membro", async () => {
    mocks.apiFromBrowser.mockResolvedValue({ ...member, role: "admin" });
    const user = userEvent.setup();
    render(<MemberActions organizationId="org-1" member={member} currentUserId="user-1" />);

    await user.selectOptions(screen.getByLabelText("Papel de Bia Lima"), "admin");

    await waitFor(() => {
      expect(mocks.apiFromBrowser).toHaveBeenCalledWith("/organizations/org-1/members/user-2", {
        method: "PATCH",
        body: { role: "admin" },
      });
    });
    expect(mocks.router.refresh).toHaveBeenCalled();
  });

  it("reverte o papel e mostra erro quando a API falha", async () => {
    mocks.apiFromBrowser.mockRejectedValue(
      new ApiError(403, "forbidden", "Apenas administradores podem executar esta ação."),
    );
    const user = userEvent.setup();
    render(<MemberActions organizationId="org-1" member={member} currentUserId="user-1" />);

    await user.selectOptions(screen.getByLabelText("Papel de Bia Lima"), "admin");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Apenas administradores podem executar esta ação.",
    );
    expect(screen.getByLabelText("Papel de Bia Lima")).toHaveValue("psychologist");
  });

  it("remove o membro após confirmação", async () => {
    mocks.apiFromBrowser.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<MemberActions organizationId="org-1" member={member} currentUserId="user-1" />);

    await user.click(screen.getByRole("button", { name: "Remover" }));

    await waitFor(() => {
      expect(mocks.apiFromBrowser).toHaveBeenCalledWith("/organizations/org-1/members/user-2", {
        method: "DELETE",
      });
    });
    expect(mocks.router.refresh).toHaveBeenCalled();
  });

  it("não remove quando a confirmação é cancelada", async () => {
    vi.mocked(window.confirm).mockReturnValue(false);
    const user = userEvent.setup();
    render(<MemberActions organizationId="org-1" member={member} currentUserId="user-1" />);

    await user.click(screen.getByRole("button", { name: "Remover" }));

    expect(mocks.apiFromBrowser).not.toHaveBeenCalled();
  });

  it("mostra erro ao remover", async () => {
    mocks.apiFromBrowser.mockRejectedValue(
      new ApiError(409, "conflict", "O proprietário não pode ser removido."),
    );
    const user = userEvent.setup();
    render(<MemberActions organizationId="org-1" member={member} currentUserId="user-1" />);

    await user.click(screen.getByRole("button", { name: "Remover" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "O proprietário não pode ser removido.",
    );
  });
});

describe("AcceptInviteButton", () => {
  it("aceita o convite e atualiza a página", async () => {
    mocks.apiFromBrowser.mockResolvedValue({ organization_id: "org-1", role: "psychologist" });
    const user = userEvent.setup();
    render(<AcceptInviteButton inviteId="invite-1" organizationName="Clínica Aurora" />);

    await user.click(screen.getByRole("button", { name: /Aceitar convite de Clínica Aurora/ }));

    await waitFor(() => {
      expect(mocks.apiFromBrowser).toHaveBeenCalledWith("/invites/invite-1/accept", {
        method: "POST",
      });
    });
    expect(mocks.router.refresh).toHaveBeenCalled();
  });

  it("mostra erro ao aceitar", async () => {
    mocks.apiFromBrowser.mockRejectedValue(
      new ApiError(403, "forbidden", "Este convite pertence a outro e-mail."),
    );
    const user = userEvent.setup();
    render(<AcceptInviteButton inviteId="invite-1" organizationName="Clínica Aurora" />);

    await user.click(screen.getByRole("button", { name: /Aceitar convite de Clínica Aurora/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Este convite pertence a outro e-mail.",
    );
  });
});

describe("RevokeInviteButton", () => {
  it("revoga o convite após confirmação", async () => {
    mocks.apiFromBrowser.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(
      <RevokeInviteButton organizationId="org-1" inviteId="invite-1" email="bia@example.com" />,
    );

    await user.click(screen.getByRole("button", { name: "Revogar" }));

    await waitFor(() => {
      expect(mocks.apiFromBrowser).toHaveBeenCalledWith("/organizations/org-1/invites/invite-1", {
        method: "DELETE",
      });
    });
    expect(mocks.router.refresh).toHaveBeenCalled();
  });

  it("não revoga quando a confirmação é cancelada", async () => {
    vi.mocked(window.confirm).mockReturnValue(false);
    const user = userEvent.setup();
    render(
      <RevokeInviteButton organizationId="org-1" inviteId="invite-1" email="bia@example.com" />,
    );

    await user.click(screen.getByRole("button", { name: "Revogar" }));

    expect(mocks.apiFromBrowser).not.toHaveBeenCalled();
  });

  it("mostra erro ao revogar", async () => {
    mocks.apiFromBrowser.mockRejectedValue(new ApiError(409, "conflict", "Convite já finalizado."));
    const user = userEvent.setup();
    render(
      <RevokeInviteButton organizationId="org-1" inviteId="invite-1" email="bia@example.com" />,
    );

    await user.click(screen.getByRole("button", { name: "Revogar" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Convite já finalizado.");
  });
});

describe("SignOutButton", () => {
  it("encerra a sessão e volta ao login", async () => {
    mocks.supabase.auth.signOut.mockResolvedValue({ error: null });
    const user = userEvent.setup();
    render(<SignOutButton />);

    await user.click(screen.getByRole("button", { name: "Sair" }));

    await waitFor(() => {
      expect(mocks.supabase.auth.signOut).toHaveBeenCalled();
    });
    expect(mocks.router.replace).toHaveBeenCalledWith("/login");
    expect(mocks.router.refresh).toHaveBeenCalled();
  });
});

describe("OrganizationSwitcher", () => {
  it("não aparece com uma única organização", () => {
    const { container } = render(
      <OrganizationSwitcher memberships={[memberships[0]]} activeId="org-1" />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("troca a organização ativa pelo cookie", async () => {
    const user = userEvent.setup();
    render(<OrganizationSwitcher memberships={memberships} activeId="org-1" />);

    await user.selectOptions(screen.getByLabelText("Organização ativa"), "org-2");

    expect(document.cookie).toContain("psique_org=org-2");
    expect(mocks.router.refresh).toHaveBeenCalled();
  });
});

describe("AppNav", () => {
  it("mostra links administrativos e marca a rota ativa", () => {
    mocks.pathname.value = "/app/invites";
    render(<AppNav isAdmin hasOrganization />);

    expect(screen.getByRole("link", { name: "Convites" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Organização" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Pacientes" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Correção de testes" })).toBeInTheDocument();
    expect(screen.getByText("Documentos").closest('[aria-disabled="true"]')).not.toBeNull();
  });

  it("esconde administração para psicólogo sem organização", () => {
    mocks.pathname.value = "/app";
    render(<AppNav isAdmin={false} hasOrganization={false} />);

    expect(screen.getByRole("link", { name: "Visão geral" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.queryByRole("link", { name: "Convites" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Organização" })).not.toBeInTheDocument();
  });

  it("marca a rota de organização", () => {
    mocks.pathname.value = "/app/settings/organization";
    render(<AppNav isAdmin hasOrganization />);

    expect(screen.getByRole("link", { name: "Organização" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("marca a rota de correção de testes", () => {
    mocks.pathname.value = "/app/assessments";
    render(<AppNav isAdmin hasOrganization />);

    expect(screen.getByRole("link", { name: "Correção de testes" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });
});
