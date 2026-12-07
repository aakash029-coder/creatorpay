import { describe, expect, it } from "vitest";
import {
  safeHttpUrlSchema,
  signupSchema,
  solanaAddressSchema,
  usernameSchema,
} from "@/lib/validation/schemas";

describe("Zod domain validation schemas", () => {
  it("validates creator usernames and blocks reserved routes", () => {
    expect(usernameSchema.parse("maya-illustrates")).toBe("maya-illustrates");
    expect(() => usernameSchema.parse("admin")).toThrow(/reserved/);
    expect(() => usernameSchema.parse("dashboard")).toThrow(/reserved/);
    expect(() => usernameSchema.parse("-bad-slug")).toThrow();
    expect(() => usernameSchema.parse("ab")).toThrow();
  });

  it("blocks non-HTTP URLs such as javascript: schemes", () => {
    expect(safeHttpUrlSchema.parse("https://creatorpay.app")).toBe("https://creatorpay.app");
    expect(() => safeHttpUrlSchema.parse("javascript:alert(1)")).toThrow();
  });

  it("validates base58 Solana addresses", () => {
    expect(solanaAddressSchema.parse("7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU")).toBeTruthy();
    expect(() => solanaAddressSchema.parse("0x1234")).toThrow();
  });

  it("enforces matching passwords on signup", () => {
    const bad = signupSchema.safeParse({
      displayName: "Maya Lin",
      username: "maya-lin",
      email: "maya@example.com",
      password: "password123",
      confirmPassword: "different123",
    });
    expect(bad.success).toBe(false);
  });
});
