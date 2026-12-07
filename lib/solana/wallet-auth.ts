import {
  address,
  getPublicKeyFromAddress,
  isAddress,
  signatureBytes,
  verifySignature,
} from "@solana/kit";
import type { SolanaNetwork } from "@/lib/config/env";

export function buildWalletVerificationMessage(params: {
  walletAddress: string;
  nonce: string;
  network: SolanaNetwork;
  issuedAtIso: string;
  expiresAtIso: string;
}): string {
  return [
    "CreatorPay Wallet Ownership Verification",
    `Wallet: ${params.walletAddress}`,
    `Network: ${params.network}`,
    `Nonce: ${params.nonce}`,
    `Issued At: ${params.issuedAtIso}`,
    `Expires At: ${params.expiresAtIso}`,
    "No blockchain transaction or fee is required.",
  ].join("\n");
}

export async function verifyWalletMessageSignature(params: {
  walletAddress: string;
  message: string;
  signatureBase64: string;
}): Promise<boolean> {
  if (!isAddress(params.walletAddress)) {
    return false;
  }

  let rawBytes: Uint8Array;
  try {
    rawBytes = new Uint8Array(Buffer.from(params.signatureBase64, "base64"));
  } catch {
    return false;
  }

  if (rawBytes.length !== 64) {
    return false;
  }

  try {
    const publicKey = await getPublicKeyFromAddress(address(params.walletAddress));
    const sig = signatureBytes(rawBytes);
    const data = new TextEncoder().encode(params.message);
    return await verifySignature(publicKey, sig, data);
  } catch {
    return false;
  }
}
