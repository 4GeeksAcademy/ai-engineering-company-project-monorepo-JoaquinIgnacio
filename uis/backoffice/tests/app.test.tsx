import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "../src/App";
import { API_BASE_URL } from "../src/services/api";

const aggregate = {
  total_records: 20,
  valid_records: 18,
  invalid_records: 2,
  invalid_breakdown: {
    client_company_missing: 1,
    category_invalid: 0,
    description_invalid: 0,
    agent_id_invalid: 0,
    customer_email_invalid: 0,
    closed_score_missing: 1,
    score_out_of_range: 0,
    ticket_id_invalid: 0,
    ticket_id_duplicate: 0,
    date_invalid: 0,
    status_invalid: 0,
    score_not_integer: 0,
  },
  category_breakdown: {
    TECHNICAL: { count: 6, percentage: 33.333333 },
    BILLING: { count: 4, percentage: 22.222222 },
    ACCESS: { count: 3, percentage: 16.666667 },
    HR_QUERY: { count: 3, percentage: 16.666667 },
    COMPLAINT: { count: 2, percentage: 11.111111 },
  },
  status_breakdown: {
    OPEN: { count: 5, percentage: 27.777778 },
    CLOSED: { count: 10, percentage: 55.555556 },
    DISCARDED: { count: 3, percentage: 16.666667 },
  },
  satisfaction: {
    scored_closed_tickets: 10,
    average: 3.8,
    score_distribution: { "1": 1, "2": 1, "3": 2, "4": 3, "5": 3 },
  },
};

function okJson(payload: unknown = aggregate) {
  return new Response(JSON.stringify(payload), { status: 200, headers: { "content-type": "application/json" } });
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => { resolve = done; });
  return { promise, resolve };
}

beforeEach(() => { vi.stubGlobal("fetch", vi.fn()); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

describe("Nexova incident backoffice", () => {
  it("shows the initial empty state and navigation", () => {
    render(<App />);
    expect(screen.getByRole("heading", { name: "Análisis de incidencias" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Tus resultados aparecerán aquí" })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: "Navegación principal" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Informes/ })).toBeDisabled();
    expect(fetch).not.toHaveBeenCalled();
  });

  it("uploads the selected CSV under the exact multipart field and renders all aggregates", async () => {
    vi.mocked(fetch).mockResolvedValue(okJson());
    const user = userEvent.setup();
    render(<App />);
    const file = new File(["fake,csv"], "support.csv", { type: "text/csv" });
    await user.upload(screen.getByLabelText("Seleccionar archivo CSV"), file);
    expect(screen.getByText("support.csv")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Analizar incidencias" }));

    await screen.findByRole("heading", { name: "Resultados del análisis" });
    expect(fetch).toHaveBeenCalledTimes(1);
    const [url, init] = vi.mocked(fetch).mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${API_BASE_URL}/api/incidents/analyze`);
    expect(init.method).toBe("POST");
    expect(init.headers).toBeUndefined();
    expect(init.body).toBeInstanceOf(FormData);
    expect((init.body as FormData).get("file")).toBe(file);
    expect(screen.getByText("20")).toBeInTheDocument();
    expect(screen.getByText("18")).toBeInTheDocument();
    expect(screen.getByText("2 inválidos")).toBeInTheDocument();
    expect(screen.getByText("3,8 / 5")).toBeInTheDocument();
    expect(screen.getByText("Facturación")).toBeInTheDocument();
    expect(screen.getByText("Descartada")).toBeInTheDocument();
    expect(screen.getByText("Falta empresa cliente")).toBeInTheDocument();
    expect(screen.getByText("Ticket cerrado sin puntuación")).toBeInTheDocument();
    expect(screen.getByText("Los motivos pueden superponerse: un registro puede incumplir más de una regla.")).toBeInTheDocument();
  });

  it("handles drag and drop selection", async () => {
    vi.mocked(fetch).mockResolvedValue(okJson());
    render(<App />);
    const dropzone = document.querySelector(".dropzone")!;
    const file = new File(["data"], "dropped.csv", { type: "text/csv" });
    fireEvent.drop(dropzone, { dataTransfer: { files: [file] } });
    expect(screen.getByText("dropped.csv")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Analizar incidencias" }));
    await screen.findByRole("heading", { name: "Resultados del análisis" });
  });

  it("rejects a non-CSV and files above the client-side size limit", async () => {
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText("Seleccionar archivo CSV");
    fireEvent.change(input, { target: { files: [new File(["bad"], "support.txt", { type: "text/plain" })] } });
    expect(screen.getByRole("alert")).toHaveTextContent("extensión .csv");
    const oversized = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "big.csv", { type: "text/csv" });
    fireEvent.change(input, { target: { files: [oversized] } });
    expect(screen.getByRole("alert")).toHaveTextContent("5 MiB");
    expect(screen.getByRole("button", { name: "Analizar incidencias" })).toBeDisabled();
  });

  it("displays loading, drops stale results on retry, and reports server errors safely", async () => {
    const first = deferred<Response>();
    vi.mocked(fetch).mockResolvedValueOnce(okJson()).mockReturnValueOnce(first.promise);
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText("Seleccionar archivo CSV");
    await user.upload(input, new File(["one"], "first.csv", { type: "text/csv" }));
    await user.click(screen.getByRole("button", { name: "Analizar incidencias" }));
    await screen.findByRole("heading", { name: "Resultados del análisis" });
    await user.upload(input, new File(["two"], "second.csv", { type: "text/csv" }));
    await user.click(screen.getByRole("button", { name: "Analizar incidencias" }));
    expect(screen.getByText("Analizando archivo…")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Resultados del análisis" })).not.toBeInTheDocument();
    first.resolve(new Response(JSON.stringify({ detail: "CSV headers do not match required columns." }), { status: 422, headers: { "content-type": "application/json" } }));
    expect(await screen.findByRole("heading", { name: "No se pudo completar la solicitud" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("No se pudo procesar el archivo");
    expect(screen.queryByText("private@example.test")).not.toBeInTheDocument();
  });

  it.each([
    [413, "límite permitido"],
    [415, "Formato no compatible"],
  ])("maps HTTP %i to a clear upload message", async (status, message) => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ detail: "server detail" }), { status, headers: { "content-type": "application/json" } }));
    const user = userEvent.setup();
    render(<App />);
    await user.upload(screen.getByLabelText("Seleccionar archivo CSV"), new File(["x"], "data.csv", { type: "text/csv" }));
    await user.click(screen.getByRole("button", { name: "Analizar incidencias" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
  });

  it("keeps retry available after network failure and gives a useful connection message", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error("network"));
    const user = userEvent.setup();
    render(<App />);
    const input = screen.getByLabelText("Seleccionar archivo CSV");
    await user.upload(input, new File(["x"], "data.csv", { type: "text/csv" }));
    await user.click(screen.getByRole("button", { name: "Analizar incidencias" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No se pudo conectar");
    expect(screen.getByRole("button", { name: "Analizar incidencias" })).toBeEnabled();
    vi.mocked(fetch).mockResolvedValueOnce(okJson());
    await user.click(screen.getByRole("button", { name: "Analizar incidencias" }));
    expect(await screen.findByRole("heading", { name: "Resultados del análisis" })).toBeInTheDocument();
  });

  it("exports aggregate CSV only after a successful analysis", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(okJson()).mockResolvedValueOnce(new Response("metric,value\ntotal_records,20\n", { status: 200, headers: { "content-type": "text/csv; charset=utf-8" } }));
    const createUrl = vi.fn(() => "blob:aggregate");
    const revokeUrl = vi.fn();
    vi.stubGlobal("URL", { ...URL, createObjectURL: createUrl, revokeObjectURL: revokeUrl });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    const user = userEvent.setup();
    render(<App />);
    expect(screen.queryByRole("button", { name: "Exportar resultados" })).not.toBeInTheDocument();
    await user.upload(screen.getByLabelText("Seleccionar archivo CSV"), new File(["x"], "data.csv", { type: "text/csv" }));
    await user.click(screen.getByRole("button", { name: "Analizar incidencias" }));
    await screen.findByRole("button", { name: "Exportar resultados" });
    await user.click(screen.getByRole("button", { name: "Exportar resultados" }));
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    expect(vi.mocked(fetch).mock.calls[1][0]).toBe(`${API_BASE_URL}/api/incidents/results/export`);
    expect(click).toHaveBeenCalled();
    expect(createUrl).toHaveBeenCalled();
    expect(createUrl.mock.calls[0][0]).toMatchObject({ type: expect.stringContaining("text/csv"), size: expect.any(Number) });
    expect(revokeUrl).toHaveBeenCalledWith("blob:aggregate");
    click.mockRestore();
  });

  it("surfaces empty export and rejects non-CSV export responses", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(okJson()).mockResolvedValueOnce(new Response(JSON.stringify({ detail: "No successful analysis is available for export." }), { status: 404, headers: { "content-type": "application/json" } }));
    const user = userEvent.setup();
    render(<App />);
    await user.upload(screen.getByLabelText("Seleccionar archivo CSV"), new File(["x"], "data.csv", { type: "text/csv" }));
    await user.click(screen.getByRole("button", { name: "Analizar incidencias" }));
    await user.click(await screen.findByRole("button", { name: "Exportar resultados" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("No successful analysis");

    vi.mocked(fetch).mockResolvedValueOnce(okJson()).mockResolvedValueOnce(new Response("not csv", { status: 200, headers: { "content-type": "text/plain" } }));
    await user.upload(screen.getByLabelText("Seleccionar archivo CSV"), new File(["x"], "again.csv", { type: "text/csv" }));
    await user.click(screen.getByRole("button", { name: "Analizar incidencias" }));
    await screen.findByRole("button", { name: "Exportar resultados" });
    await user.click(await screen.findByRole("button", { name: "Exportar resultados" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("no devolvió un archivo CSV válido");
  });
});
