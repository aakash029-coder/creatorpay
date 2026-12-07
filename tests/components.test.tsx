import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
import { UsdcAmount } from "@/components/shared/usdc-amount";
import { PaymentStatusBadge } from "@/components/shared/payment-status-badge";
import { WalletStatusBadge } from "@/components/shared/wallet-status-badge";
import { CreatorPreviewCard } from "@/components/creator/creator-preview-card";
import { LoginForm } from "@/components/auth/login-form";

describe("Core UI components", () => {
  it("renders USDC amounts with tabular numerals and handles null gracefully", () => {
    const { rerender } = render(<UsdcAmount baseUnits={15_500_000n} />);
    expect(screen.getByText(/\$15\.50/)).toBeInTheDocument();
    expect(screen.getByText("USDC")).toBeInTheDocument();

    rerender(<UsdcAmount baseUnits={null} />);
    expect(screen.getByText("--")).toBeInTheDocument();
  });

  it("renders payment and wallet status indicators", () => {
    render(
      <div>
        <PaymentStatusBadge status="confirmed" />
        <WalletStatusBadge
          state="verified"
          address="7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU"
          networkLabel="Devnet"
        />
      </div>
    );
    expect(screen.getByText("Confirmed USDC")).toBeInTheDocument();
    expect(screen.getByText("7xKX...gAsU")).toBeInTheDocument();
  });

  it("clearly labels CreatorPreviewCard as Demo Preview and switches tip selection", () => {
    render(<CreatorPreviewCard />);
    expect(screen.getByText("Demo Preview")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /\$25/i }));
    fireEvent.click(screen.getByRole("button", { name: /Preview support \(\$25 USDC\)/i }));
    expect(screen.getByRole("status")).toHaveTextContent("Preview only");
  });

  it("validates login form errors visibly", () => {
    render(<LoginForm />);
    fireEvent.click(screen.getByRole("button", { name: "Log in" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/valid email/i);
  });
});
