import { describe, expect, it } from "vitest";
import {
  creatorHandleSchema,
  loginSchema,
  normalizeHandle,
  safeHttpUrlSchema,
  signupSchema,
  solanaAddressSchema,
  usernameSchema,
} from "@/lib/validation/schemas";

describe("Zod domain validation schemas", () => {
  it("validates creator usernames/handles case-insensitively and blocks reserved routes", () => {
    expect(usernameSchema.parse("maya-illustrates")).toBe("maya-illustrates");
    expect(creatorHandleSchema.parse("@Rahul48291")).toBe("rahul48291");
    expect(normalizeHandle("  @MAYA-LIN  ")).toBe("maya-lin");
    expect(() => usernameSchema.parse("admin")).toThrow(/reserved/);
    expect(() => usernameSchema.parse("dashboard")).toThrow(/reserved/);
    expect(() => creatorHandleSchema.parse("@receipt")).toThrow(/reserved/);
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

  it("enforces strong matching passwords and no manual handle on signup", () => {
    const mismatch = signupSchema.safeParse({
      fullName: "Maya Lin",
      email: "maya@example.com",
      password: "Password123",
      confirmPassword: "Different123",
    });
    expect(mismatch.success).toBe(false);

    const weak = signupSchema.safeParse({
      fullName: "Maya Lin",
      email: "maya@example.com",
      password: "onlyletters",
      confirmPassword: "onlyletters",
    });
    expect(weak.success).toBe(false);

    const ok = signupSchema.safeParse({
      fullName: "Rahul Sharma",
      email: "Rahul@Example.com",
      password: "Password123",
      confirmPassword: "Password123",
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.email).toBe("rahul@example.com");
    }
  });

  it("validates login identifiers accepting email or Creator Handle", () => {
    expect(
      loginSchema.safeParse({ identifier: "rahul@example.com", password: "Password123" }).success
    ).toBe(true);
    expect(
      loginSchema.safeParse({ identifier: "@rahul48291", password: "Password123" }).success
    ).toBe(true);
    expect(
      loginSchema.safeParse({ identifier: "rahul48291", password: "Password123" }).success
    ).toBe(true);
    expect(
      loginSchema.safeParse({ identifier: "@admin", password: "Password123" }).success
    ).toBe(false);
    expect(
      loginSchema.safeParse({ identifier: "a", password: "Password123" }).success
    ).toBe(false);
  });
});
