import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ApiError } from "../api/client.js";
import SymptomForm from "../components/SymptomForm.jsx";

const fill = (text) => userEvent.type(screen.getByLabelText(/what are you feeling/i), text);
const submit = () => userEvent.click(screen.getByRole("button", { name: /add to my log/i }));

describe("SymptomForm", () => {
  it("blocks an empty description and does not call the API", async () => {
    const onSubmit = vi.fn();
    render(<SymptomForm onSubmit={onSubmit} />);
    await submit();
    expect(screen.getByText(/please describe your symptom/i)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("submits trimmed text with the chosen severity, then clears and confirms", async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    render(<SymptomForm onSubmit={onSubmit} />);
    await fill("  Headache  ");
    await submit();
    expect(onSubmit).toHaveBeenCalledWith({ description: "Headache", severity: 5 });
    expect(await screen.findByText(/symptom logged/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/what are you feeling/i)).toHaveValue("");
  });

  // Brief: "manage submission failures (e.g., network issues) and provide user feedback"
  it("keeps the input and offers Retry after a network failure", async () => {
    const networkError = new ApiError("network", "Can't reach the server.");
    const onSubmit = vi.fn().mockRejectedValueOnce(networkError).mockResolvedValueOnce();
    render(<SymptomForm onSubmit={onSubmit} />);
    await fill("Dizzy");
    await submit();

    expect(await screen.findByRole("alert")).toHaveTextContent(/can't reach the server/i);
    expect(screen.getByLabelText(/what are you feeling/i)).toHaveValue("Dizzy");

    await userEvent.click(screen.getByRole("button", { name: /retry/i }));
    expect(onSubmit).toHaveBeenCalledTimes(2);
    expect(await screen.findByText(/symptom logged/i)).toBeInTheDocument();
  });

  it("shows server-side field errors next to the field", async () => {
    const err = new ApiError("validation", "Fix fields", {
      fields: { description: ["Symptom description cannot be empty."] },
    });
    render(<SymptomForm onSubmit={vi.fn().mockRejectedValue(err)} />);
    await fill("x");
    await submit();
    expect(await screen.findByText(/cannot be empty/i)).toBeInTheDocument();
  });

  it("disables the button while saving to prevent double submits", async () => {
    let resolve;
    const onSubmit = vi.fn(() => new Promise((r) => { resolve = r; }));
    render(<SymptomForm onSubmit={onSubmit} />);
    await fill("Cough");
    await submit();
    expect(screen.getByRole("button", { name: /saving/i })).toBeDisabled();
    resolve();
  });
});
