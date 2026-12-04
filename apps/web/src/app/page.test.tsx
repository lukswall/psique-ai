import { render, screen } from "@testing-library/react";
import { axe } from "vitest-axe";

import Home from "./page";

describe("Home", () => {
  it("apresenta a proposta do produto", () => {
    render(<Home />);

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /documentação psicológica com ia/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/sprint 1 — identidade e tenancy/i)).toBeInTheDocument();
  });

  it("não apresenta violações críticas de acessibilidade", async () => {
    const { container } = render(<Home />);

    expect(await axe(container)).toHaveNoViolations();
  });
});
