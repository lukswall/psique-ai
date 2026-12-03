import { render, screen } from "@testing-library/react";

import { Button } from "./button";

describe("Button", () => {
  it("renderiza um botão nativo por padrão", () => {
    render(<Button>Salvar</Button>);

    expect(screen.getByRole("button", { name: "Salvar" })).toBeInTheDocument();
  });

  it("delega o elemento quando asChild está ativo", () => {
    render(
      <Button asChild>
        <a href="/casos">Casos</a>
      </Button>,
    );

    expect(screen.getByRole("link", { name: "Casos" })).toHaveAttribute("href", "/casos");
  });
});
