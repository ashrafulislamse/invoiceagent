import type { Metadata } from "next";
import { Landing } from "@/components/landing/landing";
import { fetchLandingData } from "@/lib/landing-trace";

// Re-render at most every 5 minutes — the trace replay shows a real receipt
// from the live ledger, refreshed on this cadence.
export const revalidate = 300;

export const metadata: Metadata = {
  title: "InvoiceAgent — Autonomous Invoice Verification",
  description:
    "An agent that extracts invoice data, matches it against purchase orders, and files an audit receipt. A deterministic policy gate decides what gets approved — not the model.",
};

export default async function Home() {
  const data = await fetchLandingData();
  return <Landing data={data} />;
}
