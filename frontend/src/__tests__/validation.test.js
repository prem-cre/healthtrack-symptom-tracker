import { validateEntry, validatePatientId } from "../utils/validation.js";

// Brief: "symptom descriptions are not empty and severity is within 1 to 10"
describe("validateEntry", () => {
  it("accepts a normal entry", () => {
    expect(validateEntry({ description: "Headache", severity: 5 })).toEqual({});
  });

  it.each(["", "   ", "\n\t", undefined])("rejects empty description %j", (description) => {
    expect(validateEntry({ description, severity: 5 })).toHaveProperty("description");
  });

  it.each([0, 11, -1, 5.5, "abc", NaN])("rejects severity %j", (severity) => {
    expect(validateEntry({ description: "x", severity })).toHaveProperty("severity");
  });

  it.each([1, 10, "7"])("accepts severity boundary/slider value %j", (severity) => {
    expect(validateEntry({ description: "x", severity })).toEqual({});
  });

  it("rejects descriptions over 500 characters", () => {
    expect(validateEntry({ description: "x".repeat(501), severity: 5 })).toHaveProperty("description");
  });
});

describe("validatePatientId", () => {
  it("accepts simple ids", () => expect(validatePatientId("patient-1")).toBeNull());
  it.each(["", "has space", "a/b", "<b>"])("rejects %j", (id) =>
    expect(validatePatientId(id)).not.toBeNull());
});
