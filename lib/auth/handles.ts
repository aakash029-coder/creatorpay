import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { RESERVED_USERNAMES } from "@/lib/validation/schemas";

const MAX_PREFIX_LEN = 16;

/**
 * Derives a clean lowercase alphanumeric Creator Handle prefix from a creator's full name.
 * Matches database `public.build_creator_handle_prefix`.
 */
export function buildCreatorHandlePrefix(fullName: string): string {
  const trimmed = fullName.trim();
  const firstWord = trimmed.split(/\s+/)[0] ?? "";
  const firstAlphaNum = firstWord.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();

  let prefix =
    firstAlphaNum.length >= 3
      ? firstAlphaNum
      : trimmed.replace(/[^a-zA-Z0-9]/g, "").toLowerCase();

  prefix = prefix.replace(/^-+|-+$/g, "");

  if (prefix.length < 3 || RESERVED_USERNAMES.has(prefix)) {
    prefix = "creator";
  }

  return prefix.slice(0, MAX_PREFIX_LEN);
}

/**
 * Generates a cryptographically random candidate handle such as `rahul48291`.
 */
export function generateCreatorHandleCandidate(fullName: string, digitsCount: 5 | 6 = 5): string {
  const prefix = buildCreatorHandlePrefix(fullName);
  const min = digitsCount === 5 ? 10_000 : 100_000;
  const max = digitsCount === 5 ? 100_000 : 1_000_000;
  const digits = String(crypto.randomInt(min, max));
  const maxPrefixLen = 30 - digits.length;
  return `${prefix.slice(0, maxPrefixLen)}${digits}`;
}

/**
 * Ensures an authenticated user UUID has an atomically assigned, immutable Creator Handle.
 * First checks the permanent DB handle created by `on_auth_user_created`; if missing,
 * falls back to invoking `assign_permanent_creator_handle` RPC.
 */
export async function ensurePermanentCreatorHandle(
  admin: SupabaseClient,
  userId: string,
  fullName: string
): Promise<string> {
  // Fast read path: trigger already assigned the permanent handle inside auth.users INSERT tx
  const { data: existing, error: readErr } = await admin
    .from("creator_profiles")
    .select("username")
    .eq("user_id", userId)
    .maybeSingle();

  if (!readErr && existing?.username) {
    return String(existing.username).toLowerCase();
  }

  // Fallback recovery RPC in case trigger had not provisioned yet
  const { data: rpcHandle, error: rpcErr } = await admin.rpc("assign_permanent_creator_handle", {
    p_user_id: userId,
    p_display_name: fullName,
    p_preferred_handle: null,
  });

  if (rpcErr || !rpcHandle || typeof rpcHandle !== "string") {
    throw new Error("Could not assign a permanent Creator Handle.");
  }

  return rpcHandle.toLowerCase();
}
