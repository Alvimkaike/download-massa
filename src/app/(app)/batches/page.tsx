"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Pause, Play, XCircle, RotateCcw, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

type BatchRow = {
  id: string;
  status: string;
  quantity: number;
  criteria: string;
  createdAt: string;
  profile: { username: string | null; displayName: string | null };
  counts: {
    completed: number;
    processing: number;
    pending: number;
    paused: number;
    errors: number;
    unavailable: number;
  };
};

const STATUS_LABEL: Record<string, string> = {
  PENDING: "Pendente",
  RUNNING: "Em execução",
  PAUSED: "Pausado",
  COMPLETED: "Concluído",
  CANCELLED: "Cancelado",
  FAILED: "Falhou",
};

export default function BatchesPage() {
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/batches");
    const data = await res.json();
    setBatches(data.batches ?? []);
    setLoading(false);
  }

  useEffect(() => {
    load();
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, []);

  async function runAction(id: string, action: "pause" | "resume" | "cancel" | "retry-errors") {
    setBusyId(id);
    await fetch(`/api/batches/${id}/${action}`, { method: "POST" });
    await load();
    setBusyId(null);
  }

  async function remove(id: string) {
    if (!confirm("Excluir este lote e seus jobs?")) return;
    setBusyId(id);
    await fetch(`/api/batches/${id}`, { method: "DELETE" });
    await load();
    setBusyId(null);
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Lotes</h1>
        <p className="text-sm text-muted-foreground">Acompanhe e controle seus lotes de processamento.</p>
      </div>

      <div className="rounded-xl border border-border bg-card">
        {loading ? (
          <div className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando lotes...
          </div>
        ) : batches.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            Nenhum lote criado ainda. Vá até um perfil e clique em &quot;Processar conteúdos&quot;.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {batches.map((batch) => (
              <li key={batch.id} className="flex flex-wrap items-center gap-4 px-4 py-4">
                <div className="min-w-[180px] flex-1">
                  <Link href={`/batches/${batch.id}`} className="text-sm font-medium hover:underline">
                    Lote #{batch.id.slice(-6)}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {batch.profile.displayName ?? batch.profile.username} · {batch.quantity} item(ns)
                  </p>
                </div>

                <span
                  className={cn(
                    "rounded-full px-2.5 py-1 text-xs font-medium",
                    batch.status === "COMPLETED" && "bg-emerald-500/10 text-emerald-600",
                    batch.status === "RUNNING" && "bg-primary/10 text-primary",
                    batch.status === "PAUSED" && "bg-amber-500/10 text-amber-600",
                    (batch.status === "CANCELLED" || batch.status === "FAILED") &&
                      "bg-destructive/10 text-destructive",
                    batch.status === "PENDING" && "bg-muted text-muted-foreground"
                  )}
                >
                  {STATUS_LABEL[batch.status] ?? batch.status}
                </span>

                <div className="flex gap-3 text-xs text-muted-foreground">
                  <span>✓ {batch.counts.completed}</span>
                  <span>⏳ {batch.counts.processing}</span>
                  <span>… {batch.counts.pending}</span>
                  {batch.counts.errors > 0 && (
                    <span className="text-destructive">✗ {batch.counts.errors}</span>
                  )}
                </div>

                <div className="flex items-center gap-1.5">
                  {(batch.status === "RUNNING" || batch.status === "PENDING") && (
                    <button
                      disabled={busyId === batch.id}
                      onClick={() => runAction(batch.id, "pause")}
                      title="Pausar"
                      className="rounded-lg border border-border p-1.5 hover:bg-muted"
                    >
                      <Pause className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {batch.status === "PAUSED" && (
                    <button
                      disabled={busyId === batch.id}
                      onClick={() => runAction(batch.id, "resume")}
                      title="Continuar"
                      className="rounded-lg border border-border p-1.5 hover:bg-muted"
                    >
                      <Play className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {batch.counts.errors > 0 && (
                    <button
                      disabled={busyId === batch.id}
                      onClick={() => runAction(batch.id, "retry-errors")}
                      title="Repetir erros"
                      className="rounded-lg border border-border p-1.5 hover:bg-muted"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {["RUNNING", "PENDING", "PAUSED"].includes(batch.status) && (
                    <button
                      disabled={busyId === batch.id}
                      onClick={() => runAction(batch.id, "cancel")}
                      title="Cancelar"
                      className="rounded-lg border border-border p-1.5 text-destructive hover:bg-destructive/10"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                    </button>
                  )}
                  <button
                    disabled={busyId === batch.id}
                    onClick={() => remove(batch.id)}
                    title="Excluir"
                    className="rounded-lg border border-border p-1.5 text-destructive hover:bg-destructive/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
