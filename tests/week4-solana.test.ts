// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  generateKeyPairSigner,
  getAddressFromPublicKey,
  signBytes,
} from "@solana/kit";
import { OFFICIAL_USDC_MINTS } from "@/lib/money/usdc";
import { getSolanaNetworkConfig, isOfficialUsdcMint } from "@/lib/solana/config";
import {
  assertValidSolanaWallet,
  buildUsdcTransferPlan,
  deriveUsdcAta,
  mapSolanaWalletError,
} from "@/lib/solana/usdc";
import {
  buildWalletVerificationMessage,
  verifyWalletMessageSignature,
} from "@/lib/solana/wallet-auth";
import {
  type RpcTransactionSnapshot,
  verifyUsdcTransactionSnapshot,
} from "@/lib/solana/verify-transaction";

const CREATOR_WALLET = "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU";
const ATTACKER_WALLET = "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM";
const SUPPORTER_WALLET = "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R";
const VALID_SIG =
  "5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW";
const DEVNET_USDC = OFFICIAL_USDC_MINTS["solana:devnet"];
const FAKE_USDC_MINT = "So11111111111111111111111111111111111111112";

async function buildValidDevnetTx(overrides?: {
  mint?: string;
  destinationAta?: string;
  amount?: string;
  decimals?: number;
  err?: unknown;
}): Promise<RpcTransactionSnapshot> {
  const creatorAta = await deriveUsdcAta(CREATOR_WALLET, "solana:devnet");
  const sourceAta = await deriveUsdcAta(SUPPORTER_WALLET, "solana:devnet");
  const mint = overrides?.mint ?? DEVNET_USDC;
  const destination = overrides?.destinationAta ?? creatorAta;
  const amount = overrides?.amount ?? "10000000";
  const decimals = overrides?.decimals ?? 6;

  return {
    meta: {
      err: overrides?.err ?? null,
      preTokenBalances: [
        {
          accountIndex: 1,
          mint,
          owner: CREATOR_WALLET,
          uiTokenAmount: { amount: "5000000", decimals },
        },
      ],
      postTokenBalances: [
        {
          accountIndex: 1,
          mint,
          owner: CREATOR_WALLET,
          uiTokenAmount: {
            amount: (5_000_000n + BigInt(amount)).toString(),
            decimals,
          },
        },
      ],
    },
    transaction: {
      message: {
        accountKeys: [SUPPORTER_WALLET, destination, sourceAta],
        instructions: [
          {
            program: "spl-token",
            parsed: {
              type: "transferChecked",
              info: {
                mint,
                source: sourceAta,
                destination,
                authority: SUPPORTER_WALLET,
                tokenAmount: { amount, decimals },
              },
            },
          },
        ],
      },
    },
  };
}

describe("Week 4 Solana Payment & 15-Scenario Security Audit", () => {
  const baseIntent = {
    id: "intent-1",
    creatorWalletAddress: CREATOR_WALLET,
    amountBaseUnits: 10_000_000n,
    network: "solana:devnet" as const,
    tokenMintAddress: DEVNET_USDC,
  };

  it("verifies a genuine Devnet USDC TransferChecked payment", async () => {
    const tx = await buildValidDevnetTx();
    const res = await verifyUsdcTransactionSnapshot(baseIntent, VALID_SIG, tx);
    expect(res.verified).toBe(true);
    if (res.verified) {
      expect(res.supporterWallet).toBe(SUPPORTER_WALLET);
      expect(res.transferredBaseUnits).toBe("10000000");
    }
  });

  it("1 & 2. Rejects wrong token mint and fake USDC look-alike tokens", async () => {
    expect(isOfficialUsdcMint(FAKE_USDC_MINT, "solana:devnet")).toBe(false);
    const tx = await buildValidDevnetTx({ mint: FAKE_USDC_MINT });
    const res = await verifyUsdcTransactionSnapshot(baseIntent, VALID_SIG, tx);
    expect(res.verified).toBe(false);
    if (!res.verified) {
      expect(res.outcomeStatus).toBe("rejected");
      expect(res.code).toBe("FAKE_OR_WRONG_MINT");
    }
  });

  it("3. Rejects transfers sent to the wrong recipient wallet/ATA", async () => {
    const attackerAta = await deriveUsdcAta(ATTACKER_WALLET, "solana:devnet");
    const tx = await buildValidDevnetTx({ destinationAta: attackerAta });
    const res = await verifyUsdcTransactionSnapshot(baseIntent, VALID_SIG, tx);
    expect(res.verified).toBe(false);
    if (!res.verified) {
      expect(res.outcomeStatus).toBe("rejected");
      expect(res.code).toBe("WRONG_RECIPIENT");
    }
  });

  it("4. Rejects transfers with wrong USDC amount", async () => {
    const tx = await buildValidDevnetTx({ amount: "1000000" }); // $1 instead of $10
    const res = await verifyUsdcTransactionSnapshot(baseIntent, VALID_SIG, tx);
    expect(res.verified).toBe(false);
    if (!res.verified) {
      expect(res.outcomeStatus).toBe("rejected");
    }
  });

  it("5. Rejects non-6-decimal token transfers even if mint matches", async () => {
    const tx = await buildValidDevnetTx({ decimals: 9 });
    const res = await verifyUsdcTransactionSnapshot(baseIntent, VALID_SIG, tx);
    expect(res.verified).toBe(false);
  });

  it("6. Marks failed on-chain transactions (meta.err !== null) as failed", async () => {
    const tx = await buildValidDevnetTx({ err: { InstructionError: [0, "InsufficientFunds"] } });
    const res = await verifyUsdcTransactionSnapshot(baseIntent, VALID_SIG, tx);
    expect(res.verified).toBe(false);
    if (!res.verified) {
      expect(res.outcomeStatus).toBe("failed");
      expect(res.code).toBe("TX_FAILED_ON_CHAIN");
    }
  });

  it("7. Keeps unconfirmed/null RPC responses in pending state instead of confirming", async () => {
    const res = await verifyUsdcTransactionSnapshot(baseIntent, VALID_SIG, null);
    expect(res.verified).toBe(false);
    if (!res.verified) {
      expect(res.outcomeStatus).toBe("pending");
    }
  });

  it("8. Blocks Mainnet payments while Devnet audit gate is active", async () => {
    const mainnetCfg = getSolanaNetworkConfig("solana:mainnet");
    expect(mainnetCfg.paymentsEnabled).toBe(false);
    const signer = await generateKeyPairSigner();
    await expect(
      buildUsdcTransferPlan({
        payerSigner: signer,
        supporterWallet: signer.address,
        creatorWallet: CREATOR_WALLET,
        amountBaseUnits: 5_000_000n,
        network: "solana:mainnet",
      })
    ).rejects.toThrow(/Mainnet/);
  });

  it("9, 10 & 11. Maps wallet disconnect, rejection, insufficient USDC, and insufficient SOL cleanly", () => {
    expect(mapSolanaWalletError(new Error("User rejected the request")).code).toBe("USER_REJECTED");
    expect(mapSolanaWalletError(new Error("insufficient funds for instruction")).code).toBe(
      "INSUFFICIENT_USDC"
    );
    expect(
      mapSolanaWalletError(new Error("Attempt to debit an account but found no record of a prior credit"))
        .code
    ).toBe("INSUFFICIENT_SOL");
    expect(mapSolanaWalletError(new Error("Wallet disconnected")).code).toBe("WALLET_DISCONNECTED");
  });

  it("12. Rejects invalid wallet addresses and malformed transaction signatures", async () => {
    expect(() => assertValidSolanaWallet("0xInvalidEthAddress")).toThrow();
    const tx = await buildValidDevnetTx();
    const res = await verifyUsdcTransactionSnapshot(baseIntent, "not-a-valid-signature", tx);
    expect(res.verified).toBe(false);
    if (!res.verified) {
      expect(res.code).toBe("INVALID_SIGNATURE");
    }
  });

  it("13. Verifies genuine Ed25519 signed nonce messages and rejects tampered messages", async () => {
    const signer = await generateKeyPairSigner();
    const walletAddress = await getAddressFromPublicKey(signer.keyPair.publicKey);
    const msg = buildWalletVerificationMessage({
      walletAddress,
      nonce: "nonce-1234567890abcdef",
      network: "solana:devnet",
      issuedAtIso: "2026-12-06T00:00:00.000Z",
      expiresAtIso: "2026-12-06T00:05:00.000Z",
    });

    const sigBytes = await signBytes(signer.keyPair.privateKey, new TextEncoder().encode(msg));
    const sigBase64 = Buffer.from(sigBytes).toString("base64");

    expect(
      await verifyWalletMessageSignature({
        walletAddress,
        message: msg,
        signatureBase64: sigBase64,
      })
    ).toBe(true);

    // Tampered message / replay with wrong wallet fails
    expect(
      await verifyWalletMessageSignature({
        walletAddress,
        message: `${msg}\ntampered`,
        signatureBase64: sigBase64,
      })
    ).toBe(false);
    expect(
      await verifyWalletMessageSignature({
        walletAddress: CREATOR_WALLET,
        message: msg,
        signatureBase64: sigBase64,
      })
    ).toBe(false);
  });

  it("14. Rejects payment intent with mismatched USDC mint", async () => {
    const tx = await buildValidDevnetTx();
    const res = await verifyUsdcTransactionSnapshot(
      { ...baseIntent, tokenMintAddress: FAKE_USDC_MINT },
      VALID_SIG,
      tx
    );
    expect(res.verified).toBe(false);
    if (!res.verified) {
      expect(res.code).toBe("INTENT_MINT_MISMATCH");
    }
  });

  it("15. Rejects duplicate signature replay in /api/payments/verify", async () => {
    vi.stubEnv("NEXT_PUBLIC_APP_MODE", "production");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "service-role");
    vi.stubEnv("SOLANA_RPC_URL", "https://api.devnet.solana.com");

    vi.doMock("@/lib/supabase/server", () => ({
      createSupabaseAdminClient: () => ({
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: {
                  id: "11111111-1111-4111-8111-111111111111",
                  creator_id: "c-1",
                  creator_wallet_address: CREATOR_WALLET,
                  token_mint_address: DEVNET_USDC,
                  amount_base_units: "10000000",
                  network: "solana:devnet",
                  status: "pending",
                  transaction_signature: null,
                  confirmed_at: null,
                },
                error: null,
              }),
              eq: () => ({
                neq: () => ({
                  maybeSingle: async () => ({
                    data: { id: "22222222-2222-4222-8222-222222222222" },
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        }),
      }),
    }));

    const { POST } = await import("@/app/api/payments/verify/route");
    const res = await POST(
      new Request("http://localhost:3000/api/payments/verify", {
        method: "POST",
        body: JSON.stringify({
          intentId: "11111111-1111-4111-8111-111111111111",
          transactionSignature: VALID_SIG,
        }),
      })
    );

    expect(res.status).toBe(409);
    const json = await res.json();
    expect(json.error.code).toBe("DUPLICATE_SIGNATURE");

    vi.unstubAllEnvs();
    vi.resetModules();
  });
});
