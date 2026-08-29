"use client";

import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type JobRow = {
  id: string;
  status: string;
  progress: number;
  error: string | null;
  retryCount: number;
  content: { title: string | null };
};

const STATUS_LABEL: Record<string, string> = {
  QUEUED: "Na fila",
  VALIDATING: "Validando",
  PROCESSING: "Processando",
  PAUSED: "Pausado",
  COMPLETED: "Concluído",
  FAILED: "Falhou",
  CANCELLED: "Cancelado",
  UNAVAILABLE: "Indisponível",
};

export default function BatchDetailPage() {
  const params = useParams<{ id: string }>();
  const batchId = params.id;

  const [jobs, setJobs] = useState<JobRow[]>([]);
  const [connected, setConnected] = useState(false);
  const sourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    const source = new EventSource(`/api/batches/${batchId}/stream`);
    sourceRef.current = source;

    source.onopen = () => setConnected(true);
    source.onerror = () => setConnected(false);

    source.addEventListener("snapshot", (e) => {
      const data = JSON.parse((e as MessageEvent).data);
      setJobs(data.jobs);
    });

    source.addEventListener("progress", (e) => {
      const { jobId, progress } = JSON.parse((e as MessageEvent).data);
      setJobs((prev) =>
        prev.map((j) => (j.id === jobId ? { ...j, progress: Number(progress) || j.progress } : j))
      );
    });

    return () => source.close();
  }, [batchId]);

  const completed = jobs.filter((j) => j.status === "COMPLETED").length;
  const overallProgress = jobs.length ? Math.round((completed / jobs.length) * 100) : 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Lote #{String(batchId).slice(-6)}</h1>
          <p className="text-sm text-muted-foreground">
            {connected ? "Atualizando em tempo real" : "Conectando..."}
          </p>
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4">
        <div className="flex items-center justify-between text-sm">
          <span>
            {completed} de {jobs.length} concluídos
          </span>
          <span className="text-muted-foreground">{overallProgress}%</span>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full bg-primary transition-all"
            style={{ width: `${overallProgress}%` }}
          />
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card">
        {jobs.length === 0 ? (
          <div className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando jobs...
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {jobs.map((job) => (
              <li key={job.id} className="flex flex-wrap items-center gap-4 px-4 py-3">
                <div className="min-w-[180px] flex-1">
                  <p className="truncate text-sm font-medium">
                    {job.content.title ?? "Sem título"}
                  </p>
                  {job.error && <p className="text-xs text-destructive">{job.error}</p>}
                </div>

                <div className="h-1.5 w-32 overflow-hidden rounded-full bg-muted">
                  <div
                    className={cn(
                      "h-full transition-all",
                      job.status === "FAILED" ? "bg-destructive" : "bg-primary"
                    )}
                    style={{ width: `${job.progress}%` }}
                  />
                </div>

                <span
                  className={cn(
                    "w-24 shrink-0 rounded-full px-2.5 py-1 text-center text-xs font-medium",
                    job.status === "COMPLETED" && "bg-emerald-500/10 text-emerald-600",
                    ["PROCESSING", "VALIDATING"].includes(job.status) && "bg-primary/10 text-primary",
                    job.status === "QUEUED" && "bg-muted text-muted-foreground",
                    job.status === "PAUSED" && "bg-amber-500/10 text-amber-600",
                    ["FAILED", "CANCELLED", "UNAVAILABLE"].includes(job.status) &&
                      "bg-destructive/10 text-destructive"
                  )}
                >
                  {STATUS_LABEL[job.status] ?? job.status}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
