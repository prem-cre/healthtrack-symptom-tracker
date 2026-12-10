import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import SymptomTable from "../components/SymptomTable.jsx";

const logs = [
  { id: 1, description: "Oldest", severity: 2, timestamp: "2026-12-01T10:00:00Z" },
  { id: 2, description: "Newest", severity: 8, timestamp: "2026-12-05T10:00:00Z" },
];

// Brief: "view their logged symptoms in a table format"
describe("SymptomTable", () => {
  it("shows an empty state when there are no logs", () => {
    render(<SymptomTable logs={[]} loading={false} />);
    expect(screen.getByText(/no symptoms logged yet/i)).toBeInTheDocument();
  });

  it("renders a row per log, newest first by default, and can flip", async () => {
    render(<SymptomTable logs={logs} loading={false} />);
    const bodyRows = () => screen.getAllByRole("row").slice(1);
    expect(within(bodyRows()[0]).getByText("Newest")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /newest first/i }));
    expect(within(bodyRows()[0]).getByText("Oldest")).toBeInTheDocument();
  });

  it("renders HTML in a description as inert text", () => {
    const evil = [{ id: 3, description: "<img src=x onerror=alert(1)>", severity: 5, timestamp: "2026-12-01T10:00:00Z" }];
    const { container } = render(<SymptomTable logs={evil} loading={false} />);
    expect(container.querySelector("img")).toBeNull();
    expect(screen.getByText("<img src=x onerror=alert(1)>")).toBeInTheDocument();
  });

  it("shows a loading state", () => {
    render(<SymptomTable logs={[]} loading />);
    expect(screen.getByLabelText(/loading symptoms/i)).toBeInTheDocument();
  });
});
