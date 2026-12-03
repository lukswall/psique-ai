import type { Meta, StoryObj } from "@storybook/nextjs-vite";

import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "./card";
import { Button } from "./button";

const meta = {
  title: "UI/Card",
  component: Card,
  tags: ["autodocs"],
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  render: () => (
    <Card className="w-[360px]">
      <CardHeader>
        <CardTitle>Laudo neuropsicológico</CardTitle>
        <CardDescription>Paciente sintético • Caso em andamento</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          Documento em revisão. Nenhuma sugestão de IA é aplicada automaticamente.
        </p>
      </CardContent>
      <CardFooter className="gap-2">
        <Button size="sm">Revisar</Button>
        <Button size="sm" variant="outline">
          Exportar
        </Button>
      </CardFooter>
    </Card>
  ),
};
