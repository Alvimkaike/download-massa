import { getServerSession } from "next-auth";
import { authOptions } from "@/auth/config";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";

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

export default async function QueuePage() {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string })?.id as string;

  const jobs = await db.job.findMany({
    where: { userId, status: { in: ["QUEUED", "VALIDATING", "PROCESSING", "PAUSED", "FAILED"] } },
    include: { content: { select: { title: true } }, batch: { select: { id: true } } },
    orderBy: { createdAt: "asc" },
    take: 100,
  });

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Fila</h1>
        <p className="text-sm text-muted-foreground">
          Jobs ativos, pendentes e com erro em todos os seus lotes.
        </p>
      </div>

      <div className="rounded-xl border border-border bg-card">
        {jobs.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">Fila vazia no momento.</p>
        ) : (
          <ul className="divide-y divide-border">
            {jobs.map((job) => (
              <li key={job.id} className="flex flex-wrap items-center gap-4 px-4 py-3 text-sm">
                <span className="min-w-[200px] flex-1 truncate">
                  {job.content.title ?? "Sem título"}
                </span>
                <span className="text-xs text-muted-foreground">Lote #{job.batch.id.slice(-6)}</span>
                <span className="text-xs text-muted-foreground">{job.progress}%</span>
                <span
                  className={cn(
                    "w-24 shrink-0 rounded-full px-2.5 py-1 text-center text-xs font-medium",
                    ["PROCESSING", "VALIDATING"].includes(job.status) && "bg-primary/10 text-primary",
                    job.status === "QUEUED" && "bg-muted text-muted-foreground",
                    job.status === "PAUSED" && "bg-amber-500/10 text-amber-600",
                    job.status === "FAILED" && "bg-destructive/10 text-destructive"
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
