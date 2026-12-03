import { render, screen } from "@testing-library/react";

import { Card, CardFooter } from "./card";

describe("Card", () => {
  it("renderiza o rodapé", () => {
    render(
      <Card>
        <CardFooter>Rodapé</CardFooter>
      </Card>,
    );

    expect(screen.getByText("Rodapé")).toBeInTheDocument();
  });
});
