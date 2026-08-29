import { getServerSession } from "next-auth";
import { authOptions } from "@/auth/config";
import { db } from "@/lib/db";
import { ReprocessButton } from "@/components/reprocess-button";

function formatBytes(bytes: number) {
  if (!bytes) return "0 MB";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(1)} ${units[i]}`;
}

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: { profileId?: string; dateFrom?: string; dateTo?: string };
}) {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string })?.id as string;

  const profiles = await db.profile.findMany({
    where: { userId, status: { not: "REMOVED" } },
    select: { id: true, username: true, displayName: true },
  });

  const downloads = await db.download.findMany({
    where: {
      userId,
      ...(searchParams.profileId ? { content: { profile: { id: searchParams.profileId } } } : {}),
      ...(searchParams.dateFrom || searchParams.dateTo
        ? {
            createdAt: {
              ...(searchParams.dateFrom ? { gte: new Date(searchParams.dateFrom) } : {}),
              ...(searchParams.dateTo ? { lte: new Date(searchParams.dateTo) } : {}),
            },
          }
        : {}),
    },
    include: {
      content: { include: { profile: true } },
      job: { select: { batchId: true, format: true, quality: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const totalBytes = downloads.reduce((acc, d) => acc + Number(d.sizeBytes), 0);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Histórico</h1>
        <p className="text-sm text-muted-foreground">
          {downloads.length} arquivo(s) · {formatBytes(totalBytes)} no total
        </p>
      </div>

      <form className="flex flex-wrap gap-3" method="get">
        <select
          name="profileId"
          defaultValue={searchParams.profileId ?? ""}
          className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
        >
          <option value="">Todos os perfis</option>
          {profiles.map((p) => (
            <option key={p.id} value={p.id}>
              {p.displayName ?? p.username}
            </option>
          ))}
        </select>
        <input
          type="date"
          name="dateFrom"
          defaultValue={searchParams.dateFrom ?? ""}
          className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
        />
        <input
          type="date"
          name="dateTo"
          defaultValue={searchParams.dateTo ?? ""}
          className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
        />
        <button
          type="submit"
          className="rounded-lg border border-border px-4 py-1.5 text-sm font-medium hover:bg-muted"
        >
          Filtrar
        </button>
      </form>

      <div className="rounded-xl border border-border bg-card">
        {downloads.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            Nenhum conteúdo processado ainda.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {downloads.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center gap-4 px-4 py-3 text-sm">
                <div className="min-w-[200px] flex-1">
                  <p className="truncate font-medium">{d.content.title ?? "Sem título"}</p>
                  <p className="text-xs text-muted-foreground">
                    {d.content.profile.displayName ?? d.content.profile.username} ·{" "}
                    {new Date(d.createdAt).toLocaleString("pt-BR")}
                  </p>
                </div>
                <span className="text-xs text-muted-foreground">
                  {d.job.format ?? "—"} · {d.job.quality ?? "—"}
                </span>
                <span className="text-xs text-muted-foreground">{formatBytes(Number(d.sizeBytes))}</span>
                <ReprocessButton contentId={d.contentId} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
