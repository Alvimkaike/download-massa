import { getServerSession } from "next-auth";
import { authOptions } from "@/auth/config";
import { db } from "@/lib/db";
import { StatCard } from "@/components/stat-card";
import { getCreditBalance } from "@/services/billing-service";
import Link from "next/link";

export default async function DashboardPage() {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string })?.id as string;

  const [processed, activeJobs, pendingJobs, erroredJobs, monitoredProfiles, subscription] =
    await Promise.all([
      db.job.count({ where: { userId, status: "COMPLETED" } }),
      db.job.count({ where: { userId, status: { in: ["PROCESSING", "VALIDATING"] } } }),
      db.job.count({ where: { userId, status: "QUEUED" } }),
      db.job.count({ where: { userId, status: "FAILED" } }),
      db.profile.count({ where: { userId, isMonitored: true } }),
      db.subscription.findUnique({ where: { userId }, include: { plan: true } }),
    ]);

  const storageUsed = await db.download.aggregate({
    where: { userId },
    _sum: { sizeBytes: true },
  });

  const creditBalance = await getCreditBalance(userId);

  const recentBatches = await db.batch.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    take: 5,
    include: { profile: true },
  });

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted-foreground">Visão geral da sua conta.</p>
        </div>
        <Link
          href="/profiles"
          className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Adicionar perfil
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        <StatCard label="Conteúdos processados" value={processed} />
        <StatCard label="Jobs ativos" value={activeJobs} />
        <StatCard label="Jobs pendentes" value={pendingJobs} />
        <StatCard label="Erros" value={erroredJobs} tone={erroredJobs > 0 ? "danger" : "default"} />
        <StatCard
          label="Espaço utilizado"
          value={formatBytes(Number(storageUsed._sum.sizeBytes ?? 0))}
        />
        <StatCard
          label="Plano atual"
          value={subscription?.plan.name ?? "—"}
          hint={subscription ? `${subscription.status}` : "Nenhuma assinatura ativa"}
        />
        <StatCard label="Perfis monitorados" value={monitoredProfiles} />
        <StatCard label="Créditos" value={`${creditBalance} / ${subscription?.plan.monthlyCredits ?? 0}`} />
      </div>

      <div className="rounded-xl border border-border bg-card">
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-sm font-medium">Atividade recente</h2>
        </div>
        {recentBatches.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            Nenhum lote criado ainda. Adicione um perfil para começar.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {recentBatches.map((batch) => (
              <li key={batch.id} className="flex items-center justify-between px-4 py-3 text-sm">
                <span>
                  Lote #{batch.id.slice(-6)} · {batch.profile.username ?? batch.profile.sourceUrl}
                </span>
                <span className="text-muted-foreground">{batch.status}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function formatBytes(bytes: number) {
  if (!bytes) return "0 MB";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}
