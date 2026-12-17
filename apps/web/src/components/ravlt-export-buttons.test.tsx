import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { axe } from "vitest-axe";

import { RavltExportButtons } from "@/components/app/ravlt-export-buttons";
import { ravltAssessment } from "@/test/ravlt-fixture";

const mocks = vi.hoisted(() => ({
  renderSvgToPngBlob: vi.fn(),
  triggerBlobDownload: vi.fn(),
}));

vi.mock("@/lib/assessment-export", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/assessment-export")>();
  return {
    ...actual,
    renderSvgToPngBlob: mocks.renderSvgToPngBlob,
    triggerBlobDownload: mocks.triggerBlobDownload,
  };
});

function readBlob(blob: Blob): Promise<string> {
  if (typeof blob.text === "function") {
    return blob.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

function readBlobBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === "function") {
    return blob.arrayBuffer().then((buffer) => new Uint8Array(buffer));
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error);
    reader.readAsArrayBuffer(blob);
  });
}

function appendChartSvg(): SVGSVGElement {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("id", "ravlt-chart");
  document.body.appendChild(svg);
  return svg;
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  document.getElementById("ravlt-chart")?.remove();
});

describe("RavltExportButtons", () => {
  it("baixa os dados em CSV com BOM e nome do paciente", async () => {
    const user = userEvent.setup();
    const { container } = render(<RavltExportButtons assessment={ravltAssessment} />);

    expect(screen.getByText(/Arquivos gerados localmente no navegador/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    await user.click(screen.getByRole("button", { name: "Baixar dados (CSV)" }));

    expect(mocks.triggerBlobDownload).toHaveBeenCalledTimes(1);
    const [blob, filename] = mocks.triggerBlobDownload.mock.calls[0] as [Blob, string];
    expect(filename).toBe("ravlt-paciente-sintetico-alfa-2026-12-10.csv");
    expect(blob.type).toBe("text/csv;charset=utf-8");
    const bytes = await readBlobBytes(blob);
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const text = await readBlob(blob);
    expect(text.startsWith("RAVLT — Correção de teste")).toBe(true);
    expect(text).toContain("Aprendizagem ao longo das tentativas");
    expect(text).toContain("Capacidade de reter e recuperar conteúdo");
  });

  it("informa erro quando não encontra o gráfico na página", async () => {
    const user = userEvent.setup();
    render(<RavltExportButtons assessment={ravltAssessment} />);

    await user.click(screen.getByRole("button", { name: "Baixar gráfico (PNG)" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Gráfico não encontrado na página.");
    expect(mocks.renderSvgToPngBlob).not.toHaveBeenCalled();
    expect(mocks.triggerBlobDownload).not.toHaveBeenCalled();
  });

  it("gera PNG do gráfico e exibe estado de carregamento", async () => {
    const svg = appendChartSvg();
    let resolveRender!: (blob: Blob) => void;
    const pendingRender = new Promise<Blob>((resolve) => {
      resolveRender = resolve;
    });
    mocks.renderSvgToPngBlob.mockReturnValueOnce(pendingRender);
    const user = userEvent.setup();
    render(<RavltExportButtons assessment={ravltAssessment} />);

    await user.click(screen.getByRole("button", { name: "Baixar gráfico (PNG)" }));

    const loadingButton = screen.getByRole("button", { name: "Gerando imagem..." });
    expect(loadingButton).toBeDisabled();
    expect(loadingButton).toHaveAttribute("aria-busy", "true");
    expect(mocks.renderSvgToPngBlob).toHaveBeenCalledWith(svg, 2);

    const png = new Blob(["png"], { type: "image/png" });
    resolveRender(png);

    await waitFor(() => {
      expect(mocks.triggerBlobDownload).toHaveBeenCalledWith(
        png,
        "ravlt-paciente-sintetico-alfa-2026-12-10.png",
      );
    });
    expect(screen.getByRole("button", { name: "Baixar gráfico (PNG)" })).toBeEnabled();
  });

  it("mostra mensagem da falha ao gerar PNG e permite tentar novamente", async () => {
    appendChartSvg();
    mocks.renderSvgToPngBlob.mockRejectedValueOnce(new Error("Falha sintética ao renderizar."));
    const user = userEvent.setup();
    render(<RavltExportButtons assessment={ravltAssessment} />);

    await user.click(screen.getByRole("button", { name: "Baixar gráfico (PNG)" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Falha sintética ao renderizar.");
    expect(mocks.triggerBlobDownload).not.toHaveBeenCalled();

    mocks.renderSvgToPngBlob.mockRejectedValueOnce("erro inesperado");
    await user.click(screen.getByRole("button", { name: "Baixar gráfico (PNG)" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível gerar o arquivo. Tente novamente.",
    );
  });

  it("mostra falha ao baixar CSV com mensagem de erro ou fallback", async () => {
    mocks.triggerBlobDownload.mockImplementationOnce(() => {
      throw new Error("Falha sintética ao baixar CSV.");
    });
    const user = userEvent.setup();
    render(<RavltExportButtons assessment={ravltAssessment} />);

    await user.click(screen.getByRole("button", { name: "Baixar dados (CSV)" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Falha sintética ao baixar CSV.");

    mocks.triggerBlobDownload.mockImplementationOnce(() => {
      throw "erro inesperado";
    });
    await user.click(screen.getByRole("button", { name: "Baixar dados (CSV)" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível gerar o arquivo. Tente novamente.",
    );
  });
});
