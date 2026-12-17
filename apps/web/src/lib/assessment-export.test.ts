import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  buildRavltCsv,
  exportNumber,
  ravltExportBaseName,
  renderSvgToPngBlob,
  slugifyFilenamePart,
  triggerBlobDownload,
} from "@/lib/assessment-export";
import type { AssessmentDetail } from "@/lib/api/types";
import { ravltAssessment } from "@/test/ravlt-fixture";

const SVG_NS = "http://www.w3.org/2000/svg";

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

function createChartSvg(attributes: Record<string, string> = {}): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("id", "ravlt-chart");
  for (const [name, value] of Object.entries(attributes)) {
    svg.setAttribute(name, value);
  }
  const rect = document.createElementNS(SVG_NS, "rect");
  rect.setAttribute("fill", "#ffffff");
  svg.appendChild(rect);
  return svg;
}

describe("exportação de dados do RAVLT", () => {
  it("formata números para o CSV em pt-BR", () => {
    expect(exportNumber(null)).toBe("");
    expect(exportNumber(undefined)).toBe("");
    expect(exportNumber(0)).toBe("0");
    expect(exportNumber(44)).toBe("44");
    expect(exportNumber(0.9)).toBe("0,9");
    expect(exportNumber(10 / 12)).toBe("0,8333");
    expect(exportNumber(-0.5)).toBe("-0,5");
  });

  it("gera versão segura de nome de arquivo", () => {
    expect(slugifyFilenamePart("  Paciente Sintético Alfa!! ")).toBe("paciente-sintetico-alfa");
    expect(slugifyFilenamePart("Ação & Reação")).toBe("acao-reacao");
    expect(slugifyFilenamePart("!!!")).toBe("");
    expect(slugifyFilenamePart("a".repeat(80))).toHaveLength(48);
    expect(ravltExportBaseName(ravltAssessment)).toBe("ravlt-paciente-sintetico-alfa-2026-12-10");
    expect(
      ravltExportBaseName({
        patient_name: "***",
        application_date: "2026-12-10T12:00:00Z",
      }),
    ).toBe("ravlt-paciente-2026-12-10");
  });

  it("inclui metadados, entradas, indicadores, curva, avisos e interpretação", () => {
    const csv = buildRavltCsv(ravltAssessment);
    expect(csv.endsWith("\r\n")).toBe(true);
    expect(csv).toContain("RAVLT — Correção de teste");
    expect(csv).toContain("Faixa normativa;6 a 8 anos (06-08)");
    expect(csv).toContain("Paciente;Paciente Sintético Alfa");
    expect(csv).toContain("Data da aplicação;10/12/2026");
    expect(csv).toContain("Acertos de reconhecimento (referência);48");
    expect(csv).toContain(
      "ALT;Aprendizagem ao longo das tentativas;19;50;Médio;Capacidade de reter e recuperar conteúdo;Disponível;",
    );
    expect(csv).toContain(
      "VE;Velocidade de esquecimento;0,9;;;Quanto conteúdo se mantém entre A6 e A7;Sem percentil;Sem percentil: célula vazia na tabela normativa desta faixa.",
    );
    expect(csv).toContain(
      "IP;Interferência proativa;;;;Influência do conteúdo anterior sobre o novo;Não calculável;A1 = 0: denominador zero.",
    );
    expect(csv).toContain(
      "IR;Interferência retroativa;0,8333;rótulo-sintético;;Influência do novo conteúdo sobre o anterior;Disponível;Percentil rótulo-sintético sem classificação validada na tabela auxiliar.",
    );
    expect(csv).toContain("A1;5;1;0");
    expect(csv).toContain("ALT;19;10;9");
    expect(csv).toContain("IR;0,8333;0,6;0,5");
    expect(csv).toContain('"Aviso sintético; com ponto e vírgula e ""aspas""."');
    expect(csv).toContain("Segundo aviso estrutural.");
    expect(csv).toContain('"Interpretação sintética;\ncom quebra de linha e ""aspas""."');
  });

  it("trata acertos de reconhecimento ausentes e conteúdo não-RAVLT", () => {
    const content = ravltAssessment.content;
    if (content.instrument_code !== "ravlt") {
      throw new Error("Fixture inesperada.");
    }
    const withoutHits: AssessmentDetail = {
      ...ravltAssessment,
      content: {
        ...content,
        scores: { ...content.scores, recognition_hits: null },
        warnings: [],
        interpretation: "",
      },
    };
    const csv = buildRavltCsv(withoutHits);
    expect(csv).toContain("Acertos de reconhecimento (referência);Não informado");
    expect(csv).not.toContain("Avisos");
    expect(csv).toContain("Não informada.");

    const wrongInstrument = {
      ...ravltAssessment,
      content: { ...content, instrument_code: "rias2" },
    } as unknown as AssessmentDetail;
    expect(() => buildRavltCsv(wrongInstrument)).toThrow(
      "A exportação de dados desta tela está disponível apenas para o RAVLT.",
    );
  });
});

describe("download de arquivos", () => {
  const createObjectURL = vi.fn<(blob: Blob) => string>(() => "blob:url-sintetica");
  const revokeObjectURL = vi.fn<(url: string) => void>(() => undefined);

  beforeEach(() => {
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    Object.defineProperty(URL, "createObjectURL", {
      value: createObjectURL,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      value: revokeObjectURL,
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("dispara o download e remove o link temporário", () => {
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);
    const appendSpy = vi.spyOn(document.body, "appendChild");
    const blob = new Blob(["dados"], { type: "text/csv;charset=utf-8" });

    triggerBlobDownload(blob, "ravlt-teste.csv");

    expect(createObjectURL).toHaveBeenCalledWith(blob);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    const anchor = appendSpy.mock.calls[0]?.[0] as HTMLAnchorElement;
    expect(anchor.download).toBe("ravlt-teste.csv");
    expect(anchor.href).toBe("blob:url-sintetica");
    expect(anchor.rel).toBe("noopener");
    expect(document.querySelector("a[download]")).toBeNull();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:url-sintetica");
  });
});

describe("conversão do gráfico SVG para PNG", () => {
  let imageBehavior: "load" | "error" = "load";
  const drawContext = {
    fillStyle: "",
    fillRect: vi.fn(),
    drawImage: vi.fn(),
  };
  const createObjectURL = vi.fn<(blob: Blob) => string>(() => "blob:svg-sintetico");
  const revokeObjectURL = vi.fn<(url: string) => void>(() => undefined);
  let canvasSize = { width: 0, height: 0 };

  class FakeImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    private _src = "";

    set src(value: string) {
      this._src = value;
      if (imageBehavior === "error") {
        this.onerror?.();
      } else {
        this.onload?.();
      }
    }

    get src(): string {
      return this._src;
    }
  }

  beforeEach(() => {
    imageBehavior = "load";
    canvasSize = { width: 0, height: 0 };
    drawContext.fillRect.mockClear();
    drawContext.drawImage.mockClear();
    drawContext.fillStyle = "";
    createObjectURL.mockClear();
    revokeObjectURL.mockClear();
    Object.defineProperty(URL, "createObjectURL", {
      value: createObjectURL,
      configurable: true,
      writable: true,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      value: revokeObjectURL,
      configurable: true,
      writable: true,
    });
    vi.stubGlobal("Image", FakeImage);
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      drawContext as unknown as CanvasRenderingContext2D,
    );
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (
      this: HTMLCanvasElement,
      callback,
      type,
    ) {
      canvasSize = { width: this.width, height: this.height };
      callback(new Blob(["png-sintetico"], { type: type ?? "image/png" }));
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("serializa o SVG com fundo branco e gera PNG em escala 2", async () => {
    const svg = createChartSvg({
      viewBox: "0 0 760 500",
      width: "760",
      height: "500",
    });

    const png = await renderSvgToPngBlob(svg);

    expect(png.type).toBe("image/png");
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const svgBlob = createObjectURL.mock.calls[0]?.[0] as Blob;
    expect(svgBlob.type).toBe("image/svg+xml;charset=utf-8");
    const serialized = await readBlob(svgBlob);
    expect(serialized).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(serialized).toContain('id="ravlt-chart"');
    expect(serialized).toContain('viewBox="0 0 760 500"');
    expect(serialized).toContain('fill="#ffffff"');

    expect(canvasSize).toEqual({ width: 1520, height: 1000 });
    expect(drawContext.fillStyle).toBe("#ffffff");
    expect(drawContext.fillRect).toHaveBeenCalledWith(0, 0, 1520, 1000);
    expect(drawContext.drawImage).toHaveBeenCalledTimes(1);
    expect(drawContext.drawImage.mock.calls[0]?.slice(1)).toEqual([0, 0, 1520, 1000]);
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:svg-sintetico");
  });

  it("usa largura e altura do SVG quando não há viewBox", async () => {
    const svg = createChartSvg({ width: "640", height: "320" });

    await renderSvgToPngBlob(svg, 1);

    const svgBlob = createObjectURL.mock.calls[0]?.[0] as Blob;
    const serialized = await readBlob(svgBlob);
    expect(serialized).toContain('width="640"');
    expect(serialized).toContain('height="320"');
    expect(canvasSize).toEqual({ width: 640, height: 320 });
    expect(drawContext.fillRect).toHaveBeenCalledWith(0, 0, 640, 320);
  });

  it("usa dimensões padrão quando o SVG não informa medidas", async () => {
    const svg = createChartSvg();

    await renderSvgToPngBlob(svg, 1);

    expect(drawContext.fillRect).toHaveBeenCalledWith(0, 0, 720, 410);
  });

  it("rejeita quando a imagem SVG falha ao carregar", async () => {
    imageBehavior = "error";
    const svg = createChartSvg({ viewBox: "0 0 760 500" });

    await expect(renderSvgToPngBlob(svg)).rejects.toThrow(
      "Não foi possível gerar a imagem do gráfico.",
    );
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:svg-sintetico");
  });

  it("rejeita quando o contexto 2D não está disponível", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    const svg = createChartSvg({ viewBox: "0 0 760 500" });

    await expect(renderSvgToPngBlob(svg)).rejects.toThrow(
      "Não foi possível gerar a imagem do gráfico.",
    );
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:svg-sintetico");
  });

  it("rejeita quando o navegador não gera o PNG", async () => {
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => {
      callback(null);
    });
    const svg = createChartSvg({ viewBox: "0 0 760 500" });

    await expect(renderSvgToPngBlob(svg)).rejects.toThrow(
      "Não foi possível gerar a imagem do gráfico.",
    );
  });
});
