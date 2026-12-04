import { render, screen } from "@testing-library/react";

import { Alert } from "./alert";
import { Field, FieldError, FieldHint } from "./field";
import { Input } from "./input";
import { Label } from "./label";
import { Select } from "./select";

describe("primitivos de formulário", () => {
  it("associa label, input e ajuda", () => {
    render(
      <Field>
        <Label htmlFor="email">E-mail</Label>
        <Input id="email" type="email" />
        <FieldHint>Use seu e-mail profissional.</FieldHint>
      </Field>,
    );

    expect(screen.getByLabelText("E-mail")).toHaveAttribute("type", "email");
    expect(screen.getByText("Use seu e-mail profissional.")).toBeInTheDocument();
  });

  it("não renderiza erro vazio e renderiza erro preenchido", () => {
    const { rerender } = render(<FieldError />);
    expect(screen.queryByText("Erro")).not.toBeInTheDocument();

    rerender(<FieldError>Erro</FieldError>);
    expect(screen.getByText("Erro")).toBeInTheDocument();
  });

  it("renderiza select nativo acessível", () => {
    render(
      <>
        <Label htmlFor="role">Papel</Label>
        <Select id="role" defaultValue="psychologist">
          <option value="psychologist">Psicólogo</option>
          <option value="admin">Administrador</option>
        </Select>
      </>,
    );

    expect(screen.getByLabelText("Papel")).toHaveValue("psychologist");
  });

  it("renderiza alertas com semântica adequada", () => {
    const { rerender } = render(<Alert tone="error">Falhou</Alert>);
    expect(screen.getByRole("alert")).toHaveTextContent("Falhou");

    rerender(<Alert tone="success">Salvo</Alert>);
    expect(screen.getByRole("status")).toHaveTextContent("Salvo");

    rerender(<Alert>Informação</Alert>);
    expect(screen.getByRole("status")).toHaveTextContent("Informação");
  });
});
