"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { Loader2, RefreshCw, Layers } from "lucide-react";
import { cn } from "@/lib/utils";

type ContentRow = {
  id: string;
  title: string | null;
  publishedAt: string | null;
  durationSec: number | null;
  contentType: string | null;
  isProcessed: boolean;
};

type ProfileDetail = {
  id: string;
  username: string | null;
  displayName: string | null;
  sourceUrl: string;
  contentCountKnown: number | null;
};

const QUANTITY_PRESETS = [5, 10, 20, 50, 100];
const CRITERIA = [
  { id: "recent", label: "Mais recentes" },
  { id: "oldest", label: "Mais antigos" },
  { id: "range", label: "Intervalo de datas" },
  { id: "manual", label: "Seleção manual" },
] as const;

export default function ProfileDetailPage() {
  const params = useParams<{ id: string }>();
  const profileId = params.id;
  const router = useRouter();

  const [profile, setProfile] = useState<ProfileDetail | null>(null);
  const [contents, setContents] = useState<ContentRow[]>([]);
  const [discovering, setDiscovering] = useState(false);
  const [loadingList, setLoadingList] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [quantity, setQuantity] = useState(20);
  const [customQuantity, setCustomQuantity] = useState("");
  const [criteria, setCriteria] = useState<(typeof CRITERIA)[number]["id"]>("recent");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [keyword, setKeyword] = useState("");
  const [processedFilter, setProcessedFilter] = useState<"all" | "true" | "false">("false");
  const [manualSelection, setManualSelection] = useState<Set<string>>(new Set());
  const [notice, setNotice] = useState<string | null>(null);

  async function loadProfile() {
    const res = await fetch("/api/profiles");
    const data = await res.json();
    const found = (data.profiles ?? []).find((p: ProfileDetail) => p.id === profileId);
    setProfile(found ?? null);
  }

  async function loadContents() {
    setLoadingList(true);
    const qs = new URLSearchParams();
    if (typeFilter) qs.set("contentType", typeFilter);
    if (keyword) qs.set("q", keyword);
    if (processedFilter !== "all") qs.set("processed", processedFilter);
    if (dateFrom) qs.set("dateFrom", dateFrom);
    if (dateTo) qs.set("dateTo", dateTo);

    const res = await fetch(`/api/profiles/${profileId}/discover?${qs.toString()}`);
    const data = await res.json();
    setContents(data.contents ?? []);
    setLoadingList(false);
  }

  async function handleDiscover() {
    setDiscovering(true);
    setError(null);
    const res = await fetch(`/api/profiles/${profileId}/discover`, { method: "POST" });
    const data = await res.json();
    setDiscovering(false);
    if (!res.ok) {
      setError(data.error ?? "Não foi possível buscar os conteúdos.");
      return;
    }
    await Promise.all([loadProfile(), loadContents()]);
  }

  useEffect(() => {
    loadProfile();
    loadContents().catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profileId]);

  useEffect(() => {
    loadContents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typeFilter, keyword, processedFilter, dateFrom, dateTo]);

  const orderedContents = useMemo(() => {
    const list = [...contents];
    if (criteria === "recent") {
      list.sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
    } else if (criteria === "oldest") {
      list.sort((a, b) => (a.publishedAt ?? "").localeCompare(b.publishedAt ?? ""));
    }
    return list;
  }, [contents, criteria]);

  const effectiveQuantity = customQuantity ? Number(customQuantity) || 0 : quantity;

  const selectedContentIds = useMemo(() => {
    if (criteria === "manual") return Array.from(manualSelection);
    if (criteria === "range") return orderedContents.map((c) => c.id);
    return orderedContents.slice(0, effectiveQuantity).map((c) => c.id);
  }, [criteria, manualSelection, orderedContents, effectiveQuantity]);

  function toggleManual(id: string) {
    setManualSelection((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const [creatingBatch, setCreatingBatch] = useState(false);

  async function handleCreateBatch() {
    setCreatingBatch(true);
    setNotice(null);

    const res = await fetch("/api/batches", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        profileId,
        contentIds: selectedContentIds,
        criteria,
        filters: { typeFilter, keyword, processedFilter, dateFrom, dateTo },
      }),
    });
    const data = await res.json();
    setCreatingBatch(false);

    if (!res.ok) {
      setNotice(data.error ?? "Não foi possível criar o lote.");
      return;
    }
    router.push(`/batches/${data.batch.id}`);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">
            {profile?.displayName ?? profile?.username ?? "Perfil"}
          </h1>
          <p className="text-sm text-muted-foreground">{profile?.sourceUrl}</p>
        </div>
        <button
          onClick={handleDiscover}
          disabled={discovering}
          className="flex items-center gap-2 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-60"
        >
          {discovering ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Buscar conteúdos
        </button>
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="rounded-xl border border-border bg-card p-4">
        <p className="text-sm text-muted-foreground">
          Conteúdos encontrados: <span className="font-medium text-foreground">{contents.length}</span>
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="text-sm font-medium">Quantidade</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {QUANTITY_PRESETS.map((n) => (
                <button
                  key={n}
                  onClick={() => {
                    setQuantity(n);
                    setCustomQuantity("");
                  }}
                  className={cn(
                    "rounded-lg border border-border px-3 py-1.5 text-sm",
                    quantity === n && !customQuantity
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-muted"
                  )}
                >
                  {n}
                </button>
              ))}
              <input
                value={customQuantity}
                onChange={(e) => setCustomQuantity(e.target.value.replace(/\D/g, ""))}
                placeholder="Personalizado"
                className="w-28 rounded-lg border border-border bg-card px-3 py-1.5 text-sm outline-none focus:ring-2 focus:ring-primary"
              />
            </div>
          </div>

          <div>
            <label className="text-sm font-medium">Critério</label>
            <div className="mt-2 flex flex-wrap gap-2">
              {CRITERIA.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setCriteria(c.id)}
                  className={cn(
                    "rounded-lg border border-border px-3 py-1.5 text-sm",
                    criteria === c.id ? "bg-primary text-primary-foreground" : "hover:bg-muted"
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {criteria === "range" && (
          <div className="mt-4 flex flex-wrap gap-3">
            <div>
              <label className="text-xs text-muted-foreground">De</label>
              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="block rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground">Até</label>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="block rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
              />
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap gap-3 border-t border-border pt-4">
          <input
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
            placeholder="Palavras-chave"
            className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
          />
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
          >
            <option value="">Todos os tipos</option>
            <option value="video">Vídeo</option>
            <option value="image">Imagem</option>
            <option value="audio">Áudio</option>
          </select>
          <select
            value={processedFilter}
            onChange={(e) => setProcessedFilter(e.target.value as "all" | "true" | "false")}
            className="rounded-lg border border-border bg-card px-3 py-1.5 text-sm"
          >
            <option value="all">Processados e não processados</option>
            <option value="false">Somente não processados</option>
            <option value="true">Somente já processados</option>
          </select>
        </div>

        <div className="mt-6 flex items-center justify-between">
          <p className="text-sm text-muted-foreground">
            {selectedContentIds.length} conteúdo(s) selecionado(s)
          </p>
          <button
            onClick={handleCreateBatch}
            disabled={selectedContentIds.length === 0 || creatingBatch}
            className="flex items-center gap-2 rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-primary-foreground disabled:opacity-60"
          >
            {creatingBatch ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Layers className="h-4 w-4" />
            )}
            Criar lote
          </button>
        </div>
        {notice && <p className="mt-2 text-xs text-muted-foreground">{notice}</p>}
      </div>

      <div className="rounded-xl border border-border bg-card">
        <div className="border-b border-border px-4 py-3">
          <h2 className="text-sm font-medium">Preview</h2>
        </div>
        {loadingList ? (
          <div className="flex items-center gap-2 px-4 py-6 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Carregando conteúdos...
          </div>
        ) : orderedContents.length === 0 ? (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            Nenhum conteúdo sincronizado ainda. Clique em &quot;Buscar conteúdos&quot;.
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 lg:grid-cols-4">
            {orderedContents.map((content, idx) => {
              const withinAuto = criteria !== "manual" && idx < effectiveQuantity;
              const checked = criteria === "manual" ? manualSelection.has(content.id) : withinAuto;
              return (
                <label
                  key={content.id}
                  className={cn(
                    "flex cursor-pointer flex-col gap-2 rounded-lg border p-2 text-xs",
                    checked ? "border-primary bg-primary/5" : "border-border"
                  )}
                >
                  <div className="flex aspect-video items-center justify-center rounded-md bg-muted text-muted-foreground">
                    {content.contentType ?? "conteúdo"}
                  </div>
                  <div className="flex items-start gap-2">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => criteria === "manual" && toggleManual(content.id)}
                      disabled={criteria !== "manual"}
                      className="mt-0.5"
                    />
                    <div className="min-w-0">
                      <p className="truncate font-medium">{content.title ?? "Sem título"}</p>
                      <p className="text-muted-foreground">
                        {content.publishedAt
                          ? new Date(content.publishedAt).toLocaleDateString("pt-BR")
                          : "—"}
                        {content.isProcessed && " · processado"}
                      </p>
                    </div>
                  </div>
                </label>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
