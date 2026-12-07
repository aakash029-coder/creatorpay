import type { PaymentStatus } from "@/components/shared/payment-status-badge";
import type { WalletConnectionState } from "@/components/shared/wallet-status-badge";

export interface SampleTipOption {
  id: string;
  label: string;
  amountBaseUnits: bigint;
}

export interface SampleMembershipTier {
  id: string;
  name: string;
  description: string;
  monthlyAmountBaseUnits: bigint;
  benefits: string[];
  imageUrl?: string;
  isActive: boolean;
}

export interface SampleCreatorProfile {
  username: string;
  displayName: string;
  category: string;
  bio: string;
  avatarUrl: string;
  coverUrl: string;
  websiteUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  xUrl: string;
  walletAddress: string;
  walletState: WalletConnectionState;
  networkLabel: string;
  isPublic: boolean;
}

export interface SampleTipConfig {
  tipsEnabled: boolean;
  minAmountBaseUnits: bigint;
  maxAmountBaseUnits: bigint;
  defaultAmountBaseUnits: bigint;
  supportMessage: string;
  showRecentTransactions: boolean;
  presets: SampleTipOption[];
}

export interface SamplePaymentRecord {
  id: string;
  supporterWallet: string;
  amountBaseUnits: bigint;
  paymentType: "tip" | "membership";
  status: PaymentStatus;
  signature: string;
  note?: string;
  createdAt: string;
}

export interface SampleNotification {
  id: string;
  title: string;
  message: string;
  createdAt: string;
  isRead: boolean;
}

export interface SampleSupporterMembership {
  id: string;
  tierName: string;
  supporterWallet: string;
  monthlyAmountBaseUnits: bigint;
  lastPaymentAt: string;
  suggestedRenewalAt: string;
  status: "active" | "due_for_renewal" | "cancelled";
}

export interface SampleEarningsPoint {
  day: string;
  amountBaseUnits: bigint;
}

export interface DemoWorkspaceState {
  profile: SampleCreatorProfile;
  tipConfig: SampleTipConfig;
  memberships: SampleMembershipTier[];
  payments: SamplePaymentRecord[];
  supporterMemberships: SampleSupporterMembership[];
  notifications: SampleNotification[];
  earningsSeries: SampleEarningsPoint[];
}

/**
 * Clearly labeled sample creator preview used on the landing page.
 */
export const SAMPLE_CREATOR_PREVIEW = {
  username: "maya-illustrates",
  displayName: "Maya Lin",
  category: "Digital Artist & Educator",
  bio: "Weekly Procreate brushes, indie comic sketches, and open creative tutorials. Supported directly by readers worldwide.",
  walletAddress: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
  networkLabel: "Solana Devnet (Sample Preview)",
  supportMessage: "Every USDC tip goes directly to my wallet—no middleman holding periods.",
  tipOptions: [
    { id: "tip-3", label: "Coffee", amountBaseUnits: 3_000_000n },
    { id: "tip-10", label: "Brush Pack", amountBaseUnits: 10_000_000n },
    { id: "tip-25", label: "Studio Boost", amountBaseUnits: 25_000_000n },
  ],
  memberships: [
    {
      id: "tier-supporter",
      name: "Sketchbook Club",
      description: "Monthly behind-the-scenes process sheets & layered PSD/Procreate files.",
      monthlyAmountBaseUnits: 8_000_000n,
      benefits: [
        "Monthly high-res sketch archives",
        "Early access to comic chapters",
        "Manual monthly renewal (no auto-charge)",
      ],
      isActive: true,
    },
  ],
};

/**
 * Deterministic initial Demo Mode dataset for Week 2 exploration.
 * Never represents real live blockchain balances or production revenue.
 */
export function createInitialDemoState(): DemoWorkspaceState {
  return {
    profile: {
      username: "maya-illustrates",
      displayName: "Maya Lin",
      category: "Digital Artist & Educator",
      bio: "Weekly Procreate brushes, indie comic sketches, and open creative tutorials. Supported directly by readers worldwide.",
      avatarUrl: "",
      coverUrl: "",
      websiteUrl: "https://mayalin.example.com",
      instagramUrl: "https://instagram.com/mayalin",
      youtubeUrl: "https://youtube.com/@mayalin",
      xUrl: "https://x.com/mayalin",
      walletAddress: "7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU",
      walletState: "verified",
      networkLabel: "Solana Devnet (Demo)",
      isPublic: true,
    },
    tipConfig: {
      tipsEnabled: true,
      minAmountBaseUnits: 1_000_000n,
      maxAmountBaseUnits: 500_000_000n,
      defaultAmountBaseUnits: 10_000_000n,
      supportMessage: "Every USDC tip goes directly to my wallet—no middleman holding periods.",
      showRecentTransactions: true,
      presets: [
        { id: "tip-3", label: "Coffee", amountBaseUnits: 3_000_000n },
        { id: "tip-10", label: "Brush Pack", amountBaseUnits: 10_000_000n },
        { id: "tip-25", label: "Studio Boost", amountBaseUnits: 25_000_000n },
      ],
    },
    memberships: [
      {
        id: "tier-sketchbook",
        name: "Sketchbook Club",
        description: "Monthly behind-the-scenes process sheets & layered Procreate files.",
        monthlyAmountBaseUnits: 8_000_000n,
        benefits: [
          "Monthly high-res sketch archives",
          "Early access to comic chapters",
          "Manual monthly renewal (explicit wallet approval)",
        ],
        imageUrl: "",
        isActive: true,
      },
      {
        id: "tier-studio",
        name: "Studio Patron",
        description: "Full brush library updates, quarterly feedback streams, and source files.",
        monthlyAmountBaseUnits: 20_000_000n,
        benefits: [
          "Everything in Sketchbook Club",
          "Complete Procreate brush library",
          "Name listed in monthly tutorial credits",
        ],
        imageUrl: "",
        isActive: true,
      },
    ],
    payments: [
      {
        id: "demo-pay-1",
        supporterWallet: "9WzDXwBbmkg8ZTbNMqUxvQRAyrZzDsGYdLVL9zYtAWWM",
        amountBaseUnits: 25_000_000n,
        paymentType: "tip",
        status: "confirmed",
        signature: "5VERv8NMvzbJMEkV8xnrLkEaWRtSz9CosKDYjCJjBRnbJLgp8uirBgmQpjKhoR4tjF3ZpRzrFmBV6UjKdiSZkQUW",
        note: "Loved your ink brush tutorial!",
        createdAt: "2026-12-05T14:20:00Z",
      },
      {
        id: "demo-pay-2",
        supporterWallet: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
        amountBaseUnits: 8_000_000n,
        paymentType: "membership",
        status: "confirmed",
        signature: "3Bxs4h24hBtQy9rwExW6X2d2v4Jqz6yJm7B8mW9o1pQsR2uXyZ4vN8cK7mP3qW6tR9xL2bV5nM8jK1hG4fD7sA2p",
        note: "Renewing Sketchbook Club for December.",
        createdAt: "2026-12-04T19:05:00Z",
      },
      {
        id: "demo-pay-3",
        supporterWallet: "HN7cABqLq46Es1jh92dQQisAq662SmxELLLsHHe4YWrH",
        amountBaseUnits: 10_000_000n,
        paymentType: "tip",
        status: "confirmed",
        signature: "2nQ8xK9mP4vR7tW1yZ3bN6cM5jL8hF2dG4sA9pQ7wE3rT6uY1iO5pA8sD2fG4hJ7kL9zX3cV6bN1mQ4wE8rT2yU5i",
        createdAt: "2026-12-03T11:42:00Z",
      },
      {
        id: "demo-pay-4",
        supporterWallet: "6dMh6v4c9pT7wQ2xR8nB5mL3kJ1hG9fD4sA7pE2wY6uI8",
        amountBaseUnits: 3_000_000n,
        paymentType: "tip",
        status: "submitted",
        signature: "4kL9mN2pQ5rS8tV1wX3yZ6aB9cD2eF5gH8jK1mN4pQ7rS2tU5vW8xY1zA4bC7dE9fG2hJ5kL8mN1pQ4rS7tU2vW5x",
        createdAt: "2026-12-02T09:15:00Z",
      },
      {
        id: "demo-pay-5",
        supporterWallet: "8pQ4rS7tU2vW5xY1zA4bC7dE9fG2hJ5kL8mN1pQ4rS7tU",
        amountBaseUnits: 20_000_000n,
        paymentType: "membership",
        status: "confirmed",
        signature: "6mN1pQ4rS7tU2vW5xY8zA1bC4dE7fG9hJ2kL5mN8pQ1rS4tU7vW2xY5zA8bC1dE4fG7hJ9kL2mN5pQ8rS1tU4vW7x",
        createdAt: "2026-12-01T16:30:00Z",
      },
    ],
    supporterMemberships: [
      {
        id: "sm-1",
        tierName: "Sketchbook Club",
        supporterWallet: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
        monthlyAmountBaseUnits: 8_000_000n,
        lastPaymentAt: "2026-12-04T19:05:00Z",
        suggestedRenewalAt: "2027-01-03T19:05:00Z",
        status: "active",
      },
      {
        id: "sm-2",
        tierName: "Studio Patron",
        supporterWallet: "8pQ4rS7tU2vW5xY1zA4bC7dE9fG2hJ5kL8mN1pQ4rS7tU",
        monthlyAmountBaseUnits: 20_000_000n,
        lastPaymentAt: "2026-11-05T16:30:00Z",
        suggestedRenewalAt: "2026-12-05T16:30:00Z",
        status: "due_for_renewal",
      },
    ],
    notifications: [
      {
        id: "notif-1",
        title: "Sample USDC tip received",
        message: "Demo supporter 9WzD...AWWM sent $25.00 USDC with a note.",
        createdAt: "2026-12-05T14:20:00Z",
        isRead: false,
      },
      {
        id: "notif-2",
        title: "Manual membership renewal recorded",
        message: "4k3D...rX6R renewed Sketchbook Club ($8.00 USDC).",
        createdAt: "2026-12-04T19:05:00Z",
        isRead: false,
      },
      {
        id: "notif-3",
        title: "Demo Mode active",
        message: "Live Solana Devnet transaction verification connects in Week 4.",
        createdAt: "2026-12-01T09:00:00Z",
        isRead: true,
      },
    ],
    earningsSeries: [
      { day: "Mon", amountBaseUnits: 12_000_000n },
      { day: "Tue", amountBaseUnits: 5_000_000n },
      { day: "Wed", amountBaseUnits: 20_000_000n },
      { day: "Thu", amountBaseUnits: 10_000_000n },
      { day: "Fri", amountBaseUnits: 8_000_000n },
      { day: "Sat", amountBaseUnits: 25_000_000n },
      { day: "Sun", amountBaseUnits: 18_000_000n },
    ],
  };
}
