import { z } from "zod";

export const RESERVED_USERNAMES = new Set([
  "admin",
  "api",
  "app",
  "auth",
  "creator",
  "creators",
  "dashboard",
  "demo",
  "docs",
  "embed",
  "faq",
  "features",
  "forgot-password",
  "health",
  "help",
  "how-it-works",
  "login",
  "pricing",
  "privacy",
  "receipt",
  "reset-password",
  "settings",
  "signup",
  "support",
  "terms",
  "wallet",
]);

export const DEMO_TAKEN_USERNAMES = new Set(["aarav-dev", "sol-educator", "liam-research"]);

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "Username must be at least 3 characters.")
  .max(30, "Username must be at most 30 characters.")
  .regex(
    /^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/,
    "Use lowercase letters, numbers, and hyphens only (cannot start or end with a hyphen)."
  )
  .refine((val) => !RESERVED_USERNAMES.has(val), {
    message: "This username is reserved.",
  });

export const safeHttpUrlSchema = z
  .string()
  .trim()
  .url("Enter a valid URL starting with https:// or http://.")
  .refine((val) => val.startsWith("https://") || val.startsWith("http://"), {
    message: "Only http:// and https:// URLs are allowed.",
  });

export const optionalHttpUrlSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      val === "" ||
      ((val.startsWith("https://") || val.startsWith("http://")) &&
        z.string().url().safeParse(val).success),
    {
      message: "Enter a valid URL starting with https:// or http://.",
    }
  );

export const optionalImageSourceSchema = z
  .string()
  .trim()
  .refine(
    (val) =>
      val === "" ||
      val.startsWith("data:image/png;base64,") ||
      val.startsWith("data:image/jpeg;base64,") ||
      val.startsWith("data:image/webp;base64,") ||
      ((val.startsWith("https://") || val.startsWith("http://")) &&
        z.string().url().safeParse(val).success),
    {
      message: "Use an HTTPS image URL or upload a PNG, JPEG, or WebP image.",
    }
  );

export const solanaAddressSchema = z
  .string()
  .trim()
  .regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/, "Enter a valid Solana wallet address.");

export function normalizeHandle(raw: string): string {
  return raw.trim().replace(/^@+/, "").toLowerCase();
}

export function isEmailLike(raw: string): boolean {
  const trimmed = raw.trim();
  const atIdx = trimmed.indexOf("@");
  return atIdx > 0 && trimmed.slice(atIdx + 1).includes(".");
}

export const creatorHandleSchema = z
  .string()
  .trim()
  .transform((val) => normalizeHandle(val))
  .pipe(usernameSchema);

export const passwordStrengthSchema = z
  .string()
  .min(8, "Password must be at least 8 characters.")
  .max(128, "Password must be 128 characters or fewer.")
  .refine((val) => /[a-zA-Z]/.test(val) && /\d/.test(val), {
    message: "Password must include at least one letter and one number.",
  });

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, "Enter your email address or Creator Handle.")
    .max(254, "Identifier is too long.")
    .refine(
      (val) => {
        if (isEmailLike(val)) {
          return z.string().email().safeParse(val).success;
        }
        return creatorHandleSchema.safeParse(val).success;
      },
      {
        message: "Enter a valid email address or permanent Creator Handle (e.g. @rahul48291).",
      }
    ),
  password: z.string().min(8, "Password must be at least 8 characters.").max(128),
});

export const signupSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(80, "Full name must be 80 characters or fewer."),
    email: z.string().trim().toLowerCase().email("Enter a valid email address."),
    password: passwordStrengthSchema,
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export const CREATOR_CATEGORIES = [
  "Digital Artist & Educator",
  "Open-Source Developer",
  "Writer & Newsletter",
  "Video & Podcast Creator",
  "Designer & Illustrator",
  "Freelancer",
] as const;

export const profileUpdateSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters.")
    .max(80, "Display name must be 80 characters or fewer."),
  username: usernameSchema.optional(),
  bio: z.string().trim().max(500, "Biography must be 500 characters or fewer."),
  category: z.string().trim().max(60).optional().default("Creator"),
  avatarUrl: optionalImageSourceSchema,
  coverUrl: optionalImageSourceSchema.optional().default(""),
  websiteUrl: optionalHttpUrlSchema.optional().default(""),
  instagramUrl: optionalHttpUrlSchema.optional().default(""),
  youtubeUrl: optionalHttpUrlSchema.optional().default(""),
  xUrl: optionalHttpUrlSchema.optional().default(""),
  walletAddress: solanaAddressSchema.or(z.literal("")).optional().default(""),
  isPublic: z.boolean(),
});

export const tipConfigSchema = z
  .object({
    tipsEnabled: z.boolean(),
    minAmountBaseUnits: z.bigint().positive("Minimum tip must be greater than 0 USDC."),
    maxAmountBaseUnits: z.bigint().positive("Maximum tip must be greater than 0 USDC."),
    defaultAmountBaseUnits: z.bigint().positive("Default tip must be greater than 0 USDC."),
    supportMessage: z
      .string()
      .trim()
      .max(280, "Support message must be 280 characters or fewer."),
    showRecentTransactions: z.boolean(),
    presets: z
      .array(
        z.object({
          id: z.string().min(1),
          label: z.string().trim().min(1, "Preset label is required.").max(30),
          amountBaseUnits: z.bigint().positive("Preset amount must be greater than 0 USDC."),
        })
      )
      .min(1, "Add at least one preset tip amount.")
      .max(6, "You can configure up to 6 preset amounts."),
  })
  .refine((d) => d.maxAmountBaseUnits >= d.minAmountBaseUnits, {
    message: "Maximum tip must be greater than or equal to the minimum tip.",
    path: ["maxAmountBaseUnits"],
  })
  .refine(
    (d) =>
      d.defaultAmountBaseUnits >= d.minAmountBaseUnits &&
      d.defaultAmountBaseUnits <= d.maxAmountBaseUnits,
    {
      message: "Default tip must fall between the minimum and maximum tip limits.",
      path: ["defaultAmountBaseUnits"],
    }
  )
  .refine(
    (d) =>
      d.presets.every(
        (p) =>
          p.amountBaseUnits >= d.minAmountBaseUnits && p.amountBaseUnits <= d.maxAmountBaseUnits
      ),
    {
      message: "Every preset amount must be within your minimum and maximum tip range.",
      path: ["presets"],
    }
  );

export const membershipTierSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Tier name must be at least 2 characters.")
    .max(80, "Tier name must be 80 characters or fewer."),
  description: z
    .string()
    .trim()
    .min(5, "Add a short description (at least 5 characters).")
    .max(280, "Description must be 280 characters or fewer."),
  monthlyAmountBaseUnits: z
    .bigint()
    .positive("Monthly suggested amount must be greater than 0 USDC."),
  benefits: z
    .array(z.string().trim().min(1).max(120))
    .min(1, "Add at least one supporter benefit.")
    .max(8, "Limit to 8 benefits per tier."),
  imageUrl: optionalImageSourceSchema,
  isActive: z.boolean(),
});

export const abuseReportSchema = z.object({
  creatorUsername: usernameSchema,
  reason: z.string().trim().min(3, "Provide a brief reason.").max(120, "Reason must be 120 characters or fewer."),
  note: z.string().trim().max(280, "Additional details must be 280 characters or fewer.").optional(),
});

/**
 * Deterministic message signed by a supporter's wallet when cancelling a manual monthly membership.
 */
export function buildMembershipCancelMessage(params: {
  supporterMembershipId: string;
  supporterWallet: string;
  timestampIso: string;
}): string {
  return [
    "CreatorPay Manual Membership Cancellation",
    `Membership: ${params.supporterMembershipId}`,
    `Wallet: ${params.supporterWallet}`,
    `Timestamp: ${params.timestampIso}`,
  ].join("\n");
}
