import { describe, expect, it } from "vitest";
import { submissionId } from "./submission";

describe("submissionId", () => {
  const a = { kind: "client", started_at: 1, contact_email: "a@b.co" };
  it("is a uuid, the same for a repeated request in any key order", () => {
    expect(submissionId(a)).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(submissionId({ contact_email: "a@b.co", started_at: 1, kind: "client" })).toBe(submissionId(a));
  });
  it("differs once anything changes", () => {
    expect(submissionId({ ...a, started_at: 2 })).not.toBe(submissionId(a));
  });
});
