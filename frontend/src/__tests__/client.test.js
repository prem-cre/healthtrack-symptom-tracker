import { ApiError, createSymptom, fetchSymptoms } from "../api/client.js";

const json = (status, body) => ({ ok: status < 400, status, json: async () => body });

afterEach(() => vi.restoreAllMocks());

// Brief: "error handling ... to manage submission failures (e.g., network issues)"
describe("api client error handling", () => {
  it("classifies a fetch failure as a network error", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(createSymptom({ patientId: "p", description: "x", severity: 3 })).rejects.toMatchObject({
      kind: "network",
    });
  });

  it("classifies an aborted request as a timeout", async () => {
    const abort = Object.assign(new Error("aborted"), { name: "AbortError" });
    vi.spyOn(globalThis, "fetch").mockRejectedValue(abort);
    await expect(fetchSymptoms("p")).rejects.toMatchObject({ kind: "timeout" });
  });

  it("surfaces field errors from a 400 as a validation error", async () => {
    const body = { error: { message: "Fix fields", fields: { severity: ["Too high"] } } };
    vi.spyOn(globalThis, "fetch").mockResolvedValue(json(400, body));
    const err = await createSymptom({ patientId: "p", description: "x", severity: 11 }).catch((e) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect(err.kind).toBe("validation");
    expect(err.fields.severity).toEqual(["Too high"]);
  });

  it("treats a 500 with a non-JSON body as a server error", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      status: 500,
      json: async () => { throw new Error("not json"); },
    });
    await expect(fetchSymptoms("p")).rejects.toMatchObject({ kind: "server", status: 500 });
  });

  it("returns parsed JSON on success and encodes the patient id", async () => {
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValue(json(200, []));
    await expect(fetchSymptoms("a b")).resolves.toEqual([]);
    expect(spy.mock.calls[0][0]).toContain("a%20b");
  });
});
