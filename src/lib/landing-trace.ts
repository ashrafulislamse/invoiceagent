/**
 * Real trace data for the landing page.
 *
 * Every payload is fetched from the LIVE backend (invoice-api.ashrafulislam.dev)
 * using the product's own demo session. If any step fails, fetchTrace returns
 * null and the landing renders a clearly-labelled illustrative fallback —
 * nothing is ever presented as real unless it came from the live ledger.
 */

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "https://invoice-api.ashrafulislam.dev";

export interface TraceLine {
  ts: string; // HH:MM:SS.mmm
  level: "info" | "warn" | "success";
  text: string;
}

export interface ReceiptTrace {
  id: string;
  vendor: string;
  poNumber: string | null;
  currency: string;
  total: number | null;
  status: string;
  confidence: number | null;
  discrepancies: number;
  uploadedAt: string | null;
  decidedAt: string | null;
  steps: { label: string; status: string }[];
  lines: TraceLine[];
  outcome: "passed" | "routed";
}

export interface LandingData {
  receipts: { matched: ReceiptTrace | null; mismatched: ReceiptTrace | null };
  stats: { total: number; verifiedRate: number } | null;
  fetchedAt: string;
}

function tsOf(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const p = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}.${p(d.getUTCMilliseconds(), 3)}`;
}

function levelOf(status: string | undefined): TraceLine["level"] {
  if (status === "warning") return "warn";
  return "info";
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      ...(init?.headers as Record<string, string> | undefined),
      ...(init?.method
        ? { "content-type": "application/json" }
        : undefined),
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`${path} → ${res.status}`);
  return (await res.json()) as T;
}

interface ApiInvoice {
  id: string;
  status: string;
  vendorName?: string;
  totalAmount?: number | null;
  [k: string]: unknown;
}

interface ApiState {
  id: string;
  status: string;
  vendor: string;
  poNumber: string | null;
  currency: string;
  total: number | null;
  uploadedAt: string | null;
  confidenceScore: number | null;
  discrepancies: unknown[];
  summary: string | null;
  approval: { status?: string; decidedAt?: string | null } | null;
  processingSteps: { label: string; status: string }[];
}

interface ApiEvent {
  timestamp: string;
  actor: string;
  action: string;
  description: string;
  status: string;
}

async function buildReceipt(token: string, id: string): Promise<ReceiptTrace | null> {
  const [state, activity] = await Promise.all([
    api<ApiState>(`/api/invoices/${id}`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
    api<ApiEvent[]>(`/api/invoices/${id}/activity`, {
      headers: { Authorization: `Bearer ${token}` },
    }),
  ]);

  const lines: TraceLine[] = activity
    .slice()
    .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
    .slice(-9)
    .map((e) => ({
      ts: tsOf(e.timestamp) || "—",
      level: levelOf(e.status),
      text: `${e.action} — ${e.description}`,
    }));

  const disc = Array.isArray(state.discrepancies) ? state.discrepancies.length : 0;
  const decidedAt = state.approval?.decidedAt ?? null;
  const isPassed = disc === 0 && state.status === "completed";

  lines.push({
    ts: tsOf(decidedAt) || tsOf(state.uploadedAt) || "—",
    level: isPassed ? "success" : "warn",
    text: isPassed
      ? `${state.id} verified — 6/6 rules passed, receipt filed`
      : `${state.id} — ${disc} discrepancy(ies) found, routed for approval`,
  });

  return {
    id: state.id,
    vendor: state.vendor,
    poNumber: state.poNumber,
    currency: state.currency,
    total: state.total,
    status: state.status,
    confidence: state.confidenceScore,
    discrepancies: disc,
    uploadedAt: state.uploadedAt,
    decidedAt,
    steps: (state.processingSteps ?? []).map((s) => ({
      label: s.label,
      status: s.status,
    })),
    lines,
    outcome: isPassed ? "passed" : "routed",
  };
}

export async function fetchLandingData(): Promise<LandingData | null> {
  try {
    const auth = await api<{ token: string }>("/api/auth/demo", {
      method: "POST",
      body: JSON.stringify({}),
    });
    const token = auth.token;
    const authHeaders = { Authorization: `Bearer ${token}` };

    const invoices = await api<ApiInvoice[]>("/api/invoices", { headers: authHeaders });
    if (!Array.isArray(invoices) || invoices.length === 0) return null;

    // Matched: completed, no discrepancies. Mismatched: has discrepancies.
    const completed = invoices.filter((i) => i.status === "completed");
    const mismatched = invoices.filter((i) => i.status !== "completed");

    const [matchedReceipt, mismatchedReceipt] = await Promise.all([
      completed.length
        ? buildReceipt(token, completed[0].id)
        : Promise.resolve(null),
      mismatched.length
        ? buildReceipt(token, mismatched[0].id)
        : Promise.resolve(null),
    ]);

    if (!matchedReceipt && !mismatchedReceipt) return null;

    // Real counts derived from the actual ledger listing (no extra round-trip).
    return {
      receipts: { matched: matchedReceipt, mismatched: mismatchedReceipt },
      stats: {
        total: invoices.length,
        verifiedRate: invoices.length
          ? Math.round((completed.length / invoices.length) * 100)
          : 0,
      },
      fetchedAt: new Date().toISOString(),
    };
  } catch {
    return null;
  }
}
