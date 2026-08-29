"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Loader2, Radar, Pause, Trash2, PlayCircle, RefreshCw } from "lucide-react";

type ProfileRow = {
  id: string;
  sourceUrl: string;
  username: string | null;
  displayName: string | null;
  avatarUrl: string | null;
  contentCountKnown: number | null;
  lastKnownContentAt: string | null;
  isMonitored: boolean;
  status: string;
  platform: { name: string };
  _count: { contents: number };
};

export default function ProfilesPage() {
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fetching, setFetching] = useState(true);

  async function loadProfiles() {
    setFetching(true);
    const res = await fetch("/api/profiles");
    const data = await res.json();
    setProfiles(data.profiles ?? []);
    setFetching(false);
  }

  useEffect(() => {
    loadProfiles();
  }, []);

  async function handleAnalyze(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch("/api/profiles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url }),
    });
    const data = await res.json();

    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? "Não foi possível analisar esta URL.");
      return;
    }
    setUrl("");
    loadProfiles();
  }

  async function toggleMonitor(profile: ProfileRow) {
    const res = await fetch(`/api/profiles/${profile.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isMonitored: !profile.isMonitored }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setError(data.error ?? "Não foi possível atualizar o monitoramento.");
      return;
    }
    loadProfiles();
  }

  const [checkingId, setCheckingId] = useState<string | null>(null);

  async function checkNow(profile: ProfileRow) {
    setCheckingId(profile.id);
    await fetch(`/api/profiles/${profile.id}/check-now`, { method: "POST" });
    setCheckingId(null);
  }

  async function removeProfile(profile: ProfileRow) {
    if (!confirm(`Remover ${profile.username ?? profile.sourceUrl}?`)) return;
    await fetch(`/api/profiles/${profile.id}`, { method: "DELETE" });
    loadProfiles();
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Perfis</h1>
        <p className="text-sm text-muted-foreground">
          Adicione a URL de um perfil/canal para descobrir conteúdos disponíveis.
        </p>
      </div>

      <form onSubmit={handleAnalyze} className="flex flex-col gap-2 sm:flex-row">
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="Cole a URL do perfil/canal"
          required
          className="flex-1 rounded-lg border border-border bg-card px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-primary"
        />
        <button
          type="submit"
          disabled={loading}
          className="flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-60"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Radar className="h-4 w-4" />}
          Analisar
        </button>
      </form>
      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="rounded-xl border border-border bg-card">
        {fetching ? (
          <div className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando perfis...
          </div>
        ) : profiles.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            Nenhum perfil adicionado ainda.
          </p>
        ) : (
          <ul className="divide-y divide-border">
            {profiles.map((profile) => (
              <li key={profile.id} className="flex flex-wrap items-center gap-4 px-4 py-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-medium">
                  {(profile.displayName ?? profile.username ?? "?").slice(0, 1).toUpperCase()}
                </div>
                <div className="min-w-[180px] flex-1">
                  <p className="text-sm font-medium">
                    {profile.displayName ?? profile.username ?? profile.sourceUrl}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {profile.platform.name} · @{profile.username ?? "—"}
                  </p>
                </div>
                <div className="text-xs text-muted-foreground">
                  {profile._count.contents} conteúdo(s) sincronizado(s)
                  {profile.contentCountKnown != null && ` · ${profile.contentCountKnown} disponíveis`}
                  {profile.isMonitored && (
                    <>
                      {" · monitoramento ativo"}
                      {profile.lastKnownContentAt &&
                        ` · último conhecido em ${new Date(profile.lastKnownContentAt).toLocaleDateString(
                          "pt-BR"
                        )}`}
                    </>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Link
                    href={`/profiles/${profile.id}`}
                    className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                  >
                    Processar conteúdos
                  </Link>
                  {profile.isMonitored && (
                    <button
                      onClick={() => checkNow(profile)}
                      disabled={checkingId === profile.id}
                      title="Verificar agora"
                      className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${checkingId === profile.id ? "animate-spin" : ""}`}
                      />
                      Verificar agora
                    </button>
                  )}
                  <button
                    onClick={() => toggleMonitor(profile)}
                    title={profile.isMonitored ? "Pausar monitoramento" : "Monitorar"}
                    className="flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                  >
                    {profile.isMonitored ? (
                      <>
                        <Pause className="h-3.5 w-3.5" /> Pausar
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-3.5 w-3.5" /> Monitorar
                      </>
                    )}
                  </button>
                  <button
                    onClick={() => removeProfile(profile)}
                    title="Remover"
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
