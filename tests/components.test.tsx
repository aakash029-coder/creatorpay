import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
import { UsdcAmount } from "@/components/shared/usdc-amount";
import { PaymentStatusBadge } from "@/components/shared/payment-status-badge";
import { WalletStatusBadge } from "@/components/shared/wallet-status-badge";
import { CreatorPreviewCard } from "@/components/creator/creator-preview-card";
import { Hero3DStage } from "@/components/hero/hero-3d-stage";
import { FaqAccordion } from "@/components/sections/faq-accordion";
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

  it("updates Direct USDC Payout Breakdown interactively", () => {
    render(<CreatorPreviewCard />);
    expect(screen.getByText("Direct USDC Payout Breakdown")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /\$25/i }));
    expect(screen.getAllByText(/\$25\.00/).length).toBeGreaterThanOrEqual(2);
    expect(screen.getByRole("link", { name: /Create Payment Page/i })).toHaveAttribute(
      "href",
      "/signup"
    );
  });

  it("renders Hero3DStage and updates preview USDC selection", () => {
    const { container } = render(<Hero3DStage />);
    const view = within(container);
    expect(view.getByText("Creator Studio")).toBeInTheDocument();
    fireEvent.click(view.getByRole("button", { name: /\$25/i }));
    expect(view.getByRole("button", { name: /Preview Send \$25 USDC/i })).toBeInTheDocument();
  });

  it("toggles FAQ accordion answers cleanly", () => {
    render(<FaqAccordion defaultOpenIndex={0} />);
    const secondTrigger = screen.getByRole("button", {
      name: /How much does CreatorPay cost\?/i,
    });
    expect(secondTrigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(secondTrigger);
    expect(secondTrigger).toHaveAttribute("aria-expanded", "true");
  });

  it("validates login form errors visibly", () => {
    render(<LoginForm />);
    fireEvent.click(screen.getByRole("button", { name: "Sign In" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/email address or creator handle/i);
  });
});
