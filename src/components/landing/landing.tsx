"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  FileText,
  ScanSearch,
  ShieldCheck,
  XCircle,
  Zap,
  Database,
  Receipt,
  GitBranch,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ButtonLink } from "@/components/ui/button-link";
import { Card } from "@/components/ui/card";
import type { LandingData, ReceiptTrace } from "@/lib/landing-trace";

/* ------------------------------------------------------------------ */
/* Data shapes                                                         */
/* ------------------------------------------------------------------ */

interface LandingProps {
  data: LandingData | null;
}

const RULES = [
  {
    id: "R1",
    name: "Purchase order exists",
    detail:
      "Every invoice must trace to a purchase-order record. No PO found → the invoice cannot be verified and is routed for human approval.",
  },
  {
    id: "R2",
    name: "Line presence",
    detail:
      "Each invoiced item must exist in the purchase order. An item the PO never ordered is flagged — not silently accepted.",
  },
  {
    id: "R3",
    name: "Unit price match",
    detail:
      "Invoiced unit price must equal the PO unit price. Deviations are flagged with a severity that scales with the percentage over the PO.",
  },
  {
    id: "R4",
    name: "Quantity match",
    detail:
      "Invoiced quantity must equal the ordered quantity for every line. Partial or inflated quantities become discrepancies.",
  },
  {
    id: "R5",
    name: "Approval gate",
    detail:
      "Any discrepancy blocks auto-approval. The engine is authoritative — model output can never override a failing check.",
  },
  {
    id: "R6",
    name: "Terminal state",
    detail:
      "Every invoice ends in an explicit terminal state — verified or routed. Nothing is left half-processed in the ledger.",
  },
];

const PIPELINE = [
  { n: "01", title: "Invoice Received", sub: "PDF upload · multipart", icon: FileText },
  { n: "02", title: "Extracting Invoice Data", sub: "GLM agent + fallback", icon: ScanSearch },
  { n: "03", title: "Finding Purchase Order", sub: "PO ledger lookup", icon: Database },
  { n: "04", title: "Matching & Verification", sub: "6 deterministic rules", icon: ShieldCheck },
  { n: "05", title: "Checking Discrepancies", sub: "price · quantity · presence", icon: GitBranch },
  { n: "06", title: "Routing for Approval", sub: "receipt filed · audit log", icon: Receipt },
];

/* ------------------------------------------------------------------ */
/* Trace terminal                                                      */
/* ------------------------------------------------------------------ */

const FALLBACK_LINES = [
  { ts: "—:—:—.———", level: "info" as const, text: "Example trace — illustrative" },
  { ts: "—:—:—.———", level: "info" as const, text: "Live ledger unreachable from this render" },
  { ts: "—:—:—.———", level: "success" as const, text: "Replay requires the live service — values shown are placeholders" },
];

function LevelPill({ level }: { level: "info" | "warn" | "success" }) {
  const map = {
    info: "bg-indigo-50 text-indigo-700 border-indigo-200",
    warn: "bg-warning-50 text-warning-700 border-warning-200",
    success: "bg-success-50 text-success-700 border-success-200",
  } as const;
  const label = level === "info" ? "INFO" : level === "warn" ? "WARN" : "SUCCESS";
  return (
    <span className={`inline-flex shrink-0 rounded border px-1.5 py-0.5 font-mono text-[10px] font-semibold ${map[level]}`}>
      {label}
    </span>
  );
}

function TraceCard({ data }: { data: LandingData | null }) {
  const receipts = data?.receipts;
  const matched = receipts?.matched ?? null;
  const mismatched = receipts?.mismatched ?? null;
  const hasReal = Boolean(matched || mismatched);

  const [tab, setTab] = useState<"matched" | "mismatched">("matched");
  const active: ReceiptTrace | null = tab === "matched" ? matched : mismatched;
  const lines = active?.lines ?? FALLBACK_LINES;

  const [revealed, setRevealed] = useState(() => lines.length);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current) clearInterval(timerRef.current);
    },
    []
  );

  function stopTimer() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }

  function runTrace() {
    stopTimer();
    setRevealed(0);
    timerRef.current = setInterval(() => {
      setRevealed((r) => {
        if (r >= lines.length) {
          stopTimer();
          return r;
        }
        return r + 1;
      });
    }, 320);
  }

  function switchTab(t: "matched" | "mismatched") {
    stopTimer();
    setTab(t);
    const next = t === "matched" ? matched : mismatched;
    setRevealed(next?.lines.length ?? FALLBACK_LINES.length);
  }

  const done = revealed >= lines.length;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 bg-gray-50 px-4 py-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-xs font-semibold text-gray-700">receipt-trace.log</span>
          {hasReal ? (
            <Badge tone="success">live ledger</Badge>
          ) : (
            <Badge tone="neutral">example — illustrative</Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          {matched && mismatched ? (
            <div className="flex overflow-hidden rounded-md border border-gray-200 text-xs">
              {(["matched", "mismatched"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => switchTab(t)}
                  className={`px-2.5 py-1 font-medium capitalize ${
                    tab === t ? "bg-navy-800 text-white" : "bg-white text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          ) : null}
          <Button size="sm" variant={hasReal ? "success" : "outline"} onClick={runTrace}>
            Run trace
          </Button>
        </div>
      </div>

      {active ? (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 border-b border-gray-100 px-4 py-2.5 text-xs text-gray-600">
          <span className="font-mono font-semibold text-gray-800">{active.id}</span>
          <span>Vendor: <strong className="text-gray-800">{active.vendor}</strong></span>
          {active.poNumber ? <span>PO: <strong className="text-gray-800">{active.poNumber}</strong></span> : null}
          <span>
            Confidence:{" "}
            <strong className="text-gray-800">{active.confidence !== null ? active.confidence.toFixed(1) : "—"}</strong>
          </span>
          <span>
            Discrepancies: <strong className={active.discrepancies ? "text-warning-700" : "text-success-700"}>{active.discrepancies}</strong>
          </span>
        </div>
      ) : null}

      <div className="min-h-[220px] bg-gray-950 px-4 py-3 font-mono text-[11px] leading-5 sm:text-xs">
        {lines.slice(0, revealed).map((line, i) => (
          <div key={i} className="flex items-start gap-2 py-0.5 text-gray-300">
            <span className="shrink-0 text-gray-500">[{line.ts}]</span>
            <LevelPill level={line.level} />
            <span className="break-all">{line.text}</span>
          </div>
        ))}
        {done ? (
          <div className="mt-2 flex items-center gap-2 border-t border-gray-800 pt-2 text-success-400">
            {active?.outcome === "passed" || !active ? (
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
            ) : (
              <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
            )}
            <span>
              {active?.outcome === "routed"
                ? "GATE — discrepancy blocked auto-approval · routed for human decision"
                : "SUCCESS — 6/6 rules passed, receipt filed"}
            </span>
          </div>
        ) : (
          <div className="mt-2 text-gray-500">
            <span className="animate-pulse">▋</span> replaying…
          </div>
        )}
      </div>

      {hasReal && data ? (
        <p className="border-t border-gray-100 px-4 py-2 text-[11px] text-gray-500">
          Replay of a real receipt from this deployment&apos;s ledger — timestamps, confidence and outcome are
          fetched live at render time, not scripted.
        </p>
      ) : (
        <p className="border-t border-gray-100 px-4 py-2 text-[11px] text-gray-500">
          Example trace — illustrative. Open the dashboard to replay real receipts from the live ledger.
        </p>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Pipeline                                                            */
/* ------------------------------------------------------------------ */

function PipelineCard() {
  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 p-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-gray-900">Invoice Processing Pipeline</h2>
          <p className="mt-0.5 text-sm text-gray-500">
            Six stages, one deterministic gate deciding what gets approved.
          </p>
        </div>
        <Badge tone="success" dot>
          Engine is authoritative — model output never auto-approves
        </Badge>
      </div>

      <div className="p-5">
        {/* Desktop: horizontal flow with gate branch */}
        <div className="hidden lg:block">
          <ol className="flex items-stretch gap-2">
            {PIPELINE.map((s, i) => {
              const Icon = s.icon;
              const emphasized = s.n === "04";
              return (
                <li key={s.n} className="flex flex-1 items-center gap-2">
                  <div
                    className={`relative flex-1 rounded-xl border p-3.5 ${
                      emphasized
                        ? "border-success-300 bg-success-50 shadow-sm"
                        : "border-gray-200 bg-white"
                    }`}
                  >
                    <span
                      className={`absolute right-2.5 top-2.5 flex h-4 w-4 items-center justify-center rounded-full text-[9px] font-bold text-white ${
                        emphasized ? "bg-success-500" : "bg-gray-300"
                      }`}
                      aria-hidden
                    >
                      ✓
                    </span>
                    <span
                      className={`font-mono text-[10px] font-semibold ${emphasized ? "text-success-700" : "text-gray-400"}`}
                    >
                      {s.n}
                    </span>
                    <div className="mt-1.5 flex items-center gap-2">
                      <Icon className={`h-4 w-4 shrink-0 ${emphasized ? "text-success-600" : "text-navy-700"}`} aria-hidden />
                      <p className="text-sm font-semibold leading-tight text-gray-900">{s.title}</p>
                    </div>
                    <p className="mt-1 text-[11px] leading-tight text-gray-500">{s.sub}</p>
                  </div>
                  {i < PIPELINE.length - 1 ? (
                    <ArrowRight className="h-4 w-4 shrink-0 text-gray-300" aria-hidden />
                  ) : null}
                </li>
              );
            })}
          </ol>

          {/* Gate branch after 04 */}
          <div className="mt-3 ml-[62%] flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-lg border border-success-200 bg-success-50 px-3 py-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-success-600" aria-hidden />
              <span className="text-xs font-medium text-success-700">Match → verified · receipt filed</span>
            </div>
            <div className="flex items-center gap-2 rounded-lg border border-dashed border-danger-300 bg-white px-3 py-1.5">
              <XCircle className="h-3.5 w-3.5 text-danger-500" aria-hidden />
              <span className="text-xs font-medium text-danger-600">Mismatch → routed for approval · never auto-approved</span>
            </div>
          </div>
        </div>

        {/* Mobile: vertical rail */}
        <ol className="relative space-y-3 border-l-2 border-gray-200 pl-5 lg:hidden">
          {PIPELINE.map((s) => {
            const Icon = s.icon;
            const emphasized = s.n === "04";
            return (
              <li key={s.n} className="relative">
                <span
                  className={`absolute -left-[27px] top-3.5 flex h-5 w-5 items-center justify-center rounded-full border-2 text-white ${
                    emphasized ? "border-success-500 bg-success-500" : "border-gray-300 bg-gray-400"
                  }`}
                  aria-hidden
                >
                  <CheckCircle2 className="h-3 w-3" />
                </span>
                <div
                  className={`rounded-xl border p-3 ${
                    emphasized ? "border-success-300 bg-success-50" : "border-gray-200 bg-white"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[10px] font-semibold text-gray-400">{s.n}</span>
                    <Icon className={`h-4 w-4 ${emphasized ? "text-success-600" : "text-navy-700"}`} aria-hidden />
                    <p className="text-sm font-semibold text-gray-900">{s.title}</p>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">{s.sub}</p>
                </div>
              </li>
            );
          })}
          <li className="flex flex-wrap gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-success-200 bg-success-50 px-2.5 py-1 text-xs font-medium text-success-700">
              <CheckCircle2 className="h-3 w-3" /> Match → verified
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-dashed border-danger-300 bg-white px-2.5 py-1 text-xs font-medium text-danger-600">
              <XCircle className="h-3 w-3" /> Mismatch → routed for approval
            </span>
          </li>
        </ol>
      </div>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Rules                                                               */
/* ------------------------------------------------------------------ */

function RulesCard() {
  const [open, setOpen] = useState<number | null>(null);
  return (
    <Card className="overflow-hidden">
      <div className="border-b border-gray-100 p-5">
        <h2 className="font-display text-lg font-semibold text-gray-900">Deterministic Rules</h2>
        <p className="mt-0.5 text-sm text-gray-500">
          What the gate checks on every line — tap a rule to see exactly what it enforces.
        </p>
      </div>
      <ul className="divide-y divide-gray-100">
        {RULES.map((r, i) => (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => setOpen(open === i ? null : i)}
              aria-expanded={open === i}
              className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-gray-50"
            >
              <span className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-gray-600">
                {r.id}
              </span>
              <span className="flex-1 text-sm font-medium text-gray-900">{r.name}</span>
              <ChevronDown
                className={`h-4 w-4 text-gray-400 transition-transform ${open === i ? "rotate-180" : ""}`}
                aria-hidden
              />
            </button>
            {open === i ? (
              <p className="border-t border-gray-50 bg-gray-50/60 px-5 py-3 text-xs leading-relaxed text-gray-600">
                {r.detail}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </Card>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function Landing({ data }: LandingProps) {
  const [health, setHealth] = useState<"checking" | "up" | "down">("checking");
  const stats = data?.stats ?? null;

  useEffect(() => {
    const api = process.env.NEXT_PUBLIC_API_URL ?? "https://invoice-api.ashrafulislam.dev";
    fetch(`${api}/api/health`, { signal: AbortSignal.timeout(6000) })
      .then((r) => setHealth(r.ok ? "up" : "down"))
      .catch(() => setHealth("down"));
  }, []);

  const proofChips = useMemo(
    () => [
      { icon: Zap, title: "Agent + rules", sub: "GLM extraction, deterministic gate" },
      { icon: ShieldCheck, title: "Deterministic", sub: "6 rules · nothing auto-approves on a fail" },
      { icon: Database, title: "Append-only audit", sub: "every decision logged, D1 ledger" },
    ],
    []
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Nav */}
      <header className="sticky top-0 z-20 border-b border-gray-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4 sm:px-6">
          <a href="#" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-gray-900 text-white">
              <FileText className="h-4 w-4" aria-hidden />
            </span>
            <span className="font-display text-sm font-bold text-gray-900">InvoiceAgent</span>
          </a>
          <nav className="hidden items-center gap-1 text-sm text-gray-600 md:flex" aria-label="Sections">
            <a className="rounded-lg bg-success-50 px-3 py-1.5 font-medium text-success-700" href="#pipeline">Pipeline</a>
            <a className="rounded-lg px-3 py-1.5 hover:bg-gray-100" href="#trace">Trace</a>
            <a className="rounded-lg px-3 py-1.5 hover:bg-gray-100" href="#rules">Rules</a>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <span
              className="hidden items-center gap-1.5 whitespace-nowrap rounded-full border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-600 sm:inline-flex"
              title={health === "up" ? "/api/health returned 200" : "Health endpoint unreachable"}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  health === "up" ? "bg-success-500" : health === "down" ? "bg-gray-300" : "bg-sky-500 animate-pulse"
                }`}
                aria-hidden
              />
              API {health === "up" ? "online" : health === "down" ? "offline" : "…"}
            </span>
            <ButtonLink size="sm" variant="outline" href="/login">Sign in</ButtonLink>
            <ButtonLink size="sm" href="/dashboard">
              Try the demo <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </ButtonLink>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(600px_300px_at_50%_-40px,rgba(16,185,129,0.10),transparent)]"
        />
        <div className="relative mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-20">
          <p className="text-xs font-bold tracking-[0.18em] text-success-600">INVOICE VERIFICATION</p>
          <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-gray-900 sm:text-5xl">
            InvoiceAgent
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-gray-500 sm:text-lg">
            An autonomous agent that extracts invoice data, matches it against purchase orders, and files
            an audit receipt — a deterministic policy gate decides what gets approved, not the model.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            {proofChips.map((c) => (
              <span
                key={c.title}
                className="inline-flex items-center gap-2.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 shadow-sm"
              >
                <c.icon className="h-4 w-4 text-success-600" aria-hidden />
                <span>
                  <span className="block text-xs font-semibold text-gray-900">{c.title}</span>
                  <span className="block text-[11px] text-gray-500">{c.sub}</span>
                </span>
              </span>
            ))}
          </div>
          {stats ? (
            <p className="mt-4 text-xs text-gray-500">
              Live ledger: <strong className="text-gray-800">{stats.total}</strong> invoices processed
              {stats.verifiedRate ? <> · verified rate <strong className="text-gray-800">{stats.verifiedRate}%</strong></> : null} —
              fetched from the live deployment.
            </p>
          ) : null}
        </div>
      </section>

      {/* Pipeline */}
      <section id="pipeline" className="mx-auto max-w-6xl scroll-mt-16 px-4 sm:px-6">
        <PipelineCard />
      </section>

      {/* Trace + Rules */}
      <section id="trace" className="mx-auto mt-8 grid max-w-6xl scroll-mt-16 gap-6 px-4 sm:px-6 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <TraceCard data={data} />
        </div>
        <div id="rules" className="scroll-mt-16 lg:col-span-2">
          <RulesCard />
        </div>
      </section>

      {/* Footer */}
      <footer className="mx-auto mt-10 max-w-6xl px-4 pb-10 sm:px-6">
        <div className="flex flex-col gap-3 rounded-xl border border-blue-100 bg-blue-50/60 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs leading-relaxed text-gray-600">
            <strong className="text-gray-800">Model output is not trusted by default.</strong> Every filed
            invoice must pass the deterministic policy gate — the engine decides, the agent proposes.
          </p>
          <ButtonLink size="sm" variant="outline" href="/dashboard" className="shrink-0">
            Open dashboard <ArrowRight className="h-3.5 w-3.5" aria-hidden />
          </ButtonLink>
        </div>
        <p className="mt-4 text-center text-[11px] text-gray-400">
          InvoiceAgent · FastAPI Python Workers on Cloudflare · D1 ledger + append-only audit · © 2026
        </p>
      </footer>
    </div>
  );
}
