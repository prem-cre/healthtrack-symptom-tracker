import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiError } from "../api/client.js";
import AiSummaryCard from "../components/AiSummaryCard.jsx";
import InsightsCard from "../components/InsightsCard.jsx";
import { buildChartData } from "../components/SeverityChart.jsx";

vi.mock("../api/client.js", async (importOriginal) => ({
  ...(await importOriginal()),
  generateAiSummary: vi.fn(),
}));
import { generateAiSummary } from "../api/client.js";

const logs = [
  { id: 1, timestamp: "2026-12-01T09:00:00Z", severity: 4, description: "a" },
  { id: 2, timestamp: "2026-12-02T09:00:00Z", severity: 9, description: "b" },
];

describe("buildChartData", () => {
  it("marks spikes and joins the forecast to the last real point", () => {
    const rows = buildChartData(logs, {
      spikes: [{ id: 2 }],
      forecast: [{ date: "2026-12-03", predicted_severity: 6.5 }],
    });
    expect(rows).toHaveLength(3);
    expect(rows[1]).toMatchObject({ isSpike: true, predicted: 9 });
    expect(rows[2]).toMatchObject({ predicted: 6.5 });
    expect(rows[2].severity).toBeUndefined();
  });

  it("works without a forecast", () => {
    expect(buildChartData(logs, null)).toHaveLength(2);
  });
});

describe("InsightsCard", () => {
  it("explains when there is not enough data instead of guessing", () => {
    render(<InsightsCard forecast={{ status: "insufficient_data", entries_used: 2, min_entries_for_forecast: 5, forecast: [], spikes: [] }} />);
    expect(screen.getByText(/at least 5 symptoms/i)).toBeInTheDocument();
  });

  it("shows predictions, trend wording and spikes", () => {
    render(
      <InsightsCard
        forecast={{
          status: "ok", entries_used: 20, min_entries_for_forecast: 5, min_entries_for_spikes: 8,
          slope_per_day: 0.1,
          forecast: [{ date: "2026-12-11", predicted_severity: 6.4 }],
          spikes: [{ id: 5, timestamp: "2026-11-21T09:00:00Z", severity: 9, description: "Migraine" }],
        }}
      />,
    );
    expect(screen.getByText(/drifting up/i)).toBeInTheDocument();
    expect(screen.getByText("6.4")).toBeInTheDocument();
    expect(screen.getByText(/migraine/i)).toBeInTheDocument();
    expect(screen.getByText(/not a diagnosis/i)).toBeInTheDocument();
  });
});

describe("AiSummaryCard", () => {
  beforeEach(() => vi.mocked(generateAiSummary).mockReset());

  it("disables the button until there are logs", () => {
    render(<AiSummaryCard patientId="p" hasLogs={false} />);
    expect(screen.getByRole("button", { name: /generate summary/i })).toBeDisabled();
  });

  it("shows the AI summary with its source and disclaimer", async () => {
    vi.mocked(generateAiSummary).mockResolvedValue({
      summary: "Patient reports headaches.", source: "gemini", disclaimer: "Not medical advice.",
    });
    render(<AiSummaryCard patientId="p" hasLogs />);
    await userEvent.click(screen.getByRole("button", { name: /generate summary/i }));
    expect(await screen.findByText("Patient reports headaches.")).toBeInTheDocument();
    expect(screen.getByText(/written by google gemini/i)).toBeInTheDocument();
    expect(screen.getByText(/not medical advice/i)).toBeInTheDocument();
  });

  it("labels the fallback summary honestly", async () => {
    vi.mocked(generateAiSummary).mockResolvedValue({ summary: "Basic.", source: "fallback", disclaimer: "d" });
    render(<AiSummaryCard patientId="p" hasLogs />);
    await userEvent.click(screen.getByRole("button", { name: /generate summary/i }));
    expect(await screen.findByText(/basic summary \(ai unavailable/i)).toBeInTheDocument();
  });

  it("shows an error with Retry when the request fails", async () => {
    vi.mocked(generateAiSummary)
      .mockRejectedValueOnce(new ApiError("network", "Can't reach the server."))
      .mockResolvedValueOnce({ summary: "Recovered.", source: "gemini", disclaimer: "d" });
    render(<AiSummaryCard patientId="p" hasLogs />);
    await userEvent.click(screen.getByRole("button", { name: /generate summary/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/can't reach/i);
    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(await screen.findByText("Recovered.")).toBeInTheDocument();
  });
});
