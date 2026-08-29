"use client";

import { useEffect, useState } from "react";
import { Loader2, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Plan = {
  id: string;
  slug: string;
  name: string;
  monthlyContentLimit: number;
  maxMonitoredProfiles: number;
  maxConcurrency: number;
  monthlyCredits: number;
  priceCents: number;
};

type BillingSummary = {
  plan: Plan;
  status: string;
  creditBalance: number;
  monthlyContentUsed: number;
  storageUsedBytes: number;
};

type CreditTx = {
  id: string;
  action: string;
  credits: number;
  createdAt: string;
};

function formatBytes(bytes: number) {
  if (!bytes) return "0 MB";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

function formatPrice(cents: number) {
  if (!cents) return "Grátis";
  return `R$ ${(cents / 100).toFixed(2)}/mês`;
}

export default function BillingPage() {
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [history, setHistory] = useState<CreditTx[]>([]);
  const [loading, setLoading] = useState(true);
  const [changingTo, setChangingTo] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const [summaryRes, plansRes, historyRes] = await Promise.all([
      fetch("/api/billing"),
      fetch("/api/plans"),
      fetch("/api/billing/credits"),
    ]);
    setSummary(await summaryRes.json());
    const plansData = await plansRes.json();
    setPlans(plansData.plans ?? []);
    const historyData = await historyRes.json();
    setHistory(historyData.history ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  async function handleChangePlan(slug: string) {
    setChangingTo(slug);
    await fetch("/api/billing/change-plan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ planSlug: slug }),
    });
    await load();
    setChangingTo(null);
  }

  if (loading || !summary) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Carregando...
      </div>
    );
  }

  const contentPct = Math.min(
    100,
    Math.round((summary.monthlyContentUsed / summary.plan.monthlyContentLimit) * 100)
  );
  const creditsPct = Math.min(
    100,
    Math.round((summary.creditBalance / summary.plan.monthlyCredits) * 100)
  );

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Plano e cobrança</h1>
        <p className="text-sm text-muted-foreground">
          Gateway de pagamento ainda não conectado — troca de plano é imediata para fins de teste.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Plano atual</p>
          <p className="mt-1 text-xl font-semibold">{summary.plan.name}</p>
          <p className="text-xs text-muted-foreground">{summary.status}</p>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Créditos</p>
          <p className="mt-1 text-xl font-semibold">
            {summary.creditBalance} / {summary.plan.monthlyCredits}
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary" style={{ width: `${Math.max(0, creditsPct)}%` }} />
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Conteúdos este mês</p>
          <p className="mt-1 text-xl font-semibold">
            {summary.monthlyContentUsed} / {summary.plan.monthlyContentLimit}
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full bg-primary" style={{ width: `${contentPct}%` }} />
          </div>
        </div>
      </div>

      <p className="text-xs text-muted-foreground">
        Armazenamento utilizado: {formatBytes(summary.storageUsedBytes)}
      </p>

      <div>
        <h2 className="mb-3 text-lg font-medium">Planos disponíveis</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = plan.id === summary.plan.id;
            return (
              <div
                key={plan.id}
                className={cn(
                  "flex flex-col gap-3 rounded-xl border p-4",
                  isCurrent ? "border-primary bg-primary/5" : "border-border bg-card"
                )}
              >
                <div>
                  <p className="font-medium">{plan.name}</p>
                  <p className="text-sm text-muted-foreground">{formatPrice(plan.priceCents)}</p>
                </div>
                <ul className="flex-1 space-y-1 text-xs text-muted-foreground">
                  <li>{plan.monthlyContentLimit} conteúdos/mês</li>
                  <li>{plan.maxMonitoredProfiles} perfis monitorados</li>
                  <li>Concorrência: {plan.maxConcurrency}</li>
                  <li>{plan.monthlyCredits} créditos/mês</li>
                </ul>
                <button
                  onClick={() => handleChangePlan(plan.slug)}
                  disabled={isCurrent || changingTo === plan.slug}
                  className={cn(
                    "flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-medium disabled:opacity-60",
                    isCurrent
                      ? "border border-border"
                      : "bg-primary text-primary-foreground"
                  )}
                >
                  {isCurrent ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" /> Plano atual
                    </>
                  ) : changingTo === plan.slug ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    "Selecionar"
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card">
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-sm font-medium">Histórico de consumo</h2>
        </div>
        {history.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">Nenhum consumo registrado ainda.</p>
        ) : (
          <ul className="divide-y divide-border">
            {history.map((tx) => (
              <li key={tx.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                <span>{tx.action}</span>
                <span className={tx.credits < 0 ? "text-destructive" : "text-emerald-600"}>
                  {tx.credits > 0 ? "+" : ""}
                  {tx.credits}
                </span>
                <span className="text-xs text-muted-foreground">
                  {new Date(tx.createdAt).toLocaleString("pt-BR")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
