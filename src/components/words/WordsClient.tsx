"use client";

import { useCallback, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Check,
  Edit3,
  Loader2,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import type { PartOfSpeech } from "@/data/seed-words";
import type { LearningStatus } from "@/lib/srs";
import { PageTransition } from "@/components/PageTransition";

interface WordRow {
  id: string;
  english: string;
  partOfSpeech: PartOfSpeech;
  definition: string;
  russian: string;
  example: string;
  ipa: string | null;
  isSeed: boolean;
  status: LearningStatus;
  intervalDays: number;
  correctCount: number;
  wrongCount: number;
}

interface Summary {
  total: number;
  new: number;
  learning: number;
  known: number;
}

const STATUS_BADGE: Record<LearningStatus, string> = {
  new: "border-border bg-surface text-text-muted",
  learning: "border-almost-border bg-almost-bg text-almost",
  known: "border-correct-border bg-correct-bg text-correct",
};

export function WordsClient() {
  const [words, setWords] = useState<WordRow[]>([]);
  const [summary, setSummary] = useState<Summary>({
    total: 0,
    new: 0,
    learning: 0,
    known: 0,
  });
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [posFilter, setPosFilter] = useState("all");

  // Modal states
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingWord, setEditingWord] = useState<WordRow | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  // Form states
  const [english, setEnglish] = useState("");
  const [russian, setRussian] = useState("");
  const [definition, setDefinition] = useState("");
  const [partOfSpeech, setPartOfSpeech] = useState<PartOfSpeech>("noun");
  const [example, setExample] = useState("");
  const [ipa, setIpa] = useState("");
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  // CSV states
  const [csvText, setCsvText] = useState(
    "english,russian,definition\nserendipity,счастливая случайность,The occurrence of finding pleasant things by chance."
  );
  const [importStatus, setImportStatus] = useState("");
  const [importError, setImportError] = useState("");
  const [importing, setImporting] = useState(false);

  const loadWords = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (statusFilter !== "all") params.set("status", statusFilter);
      if (posFilter !== "all") params.set("pos", posFilter);
      const res = await fetch(`/api/words?${params.toString()}`, {
        cache: "no-store",
      });
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      setWords(data.words ?? []);
      setSummary(
        data.summary ?? { total: 0, new: 0, learning: 0, known: 0 }
      );
    } finally {
      setLoading(false);
    }
  }, [query, statusFilter, posFilter]);

  useEffect(() => {
    const t = setTimeout(loadWords, 180);
    return () => clearTimeout(t);
  }, [loadWords]);

  const openAddModal = () => {
    setEditingWord(null);
    setEnglish("");
    setRussian("");
    setDefinition("");
    setPartOfSpeech("noun");
    setExample("");
    setIpa("");
    setFormError("");
    setEditorOpen(true);
  };

  const openEditModal = (w: WordRow) => {
    setEditingWord(w);
    setEnglish(w.english);
    setRussian(w.russian);
    setDefinition(w.definition);
    setPartOfSpeech(w.partOfSpeech);
    setExample(w.example);
    setIpa(w.ipa ?? "");
    setFormError("");
    setEditorOpen(true);
  };

  const handleSaveWord = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      const url = editingWord ? `/api/words/${editingWord.id}` : "/api/words";
      const method = editingWord ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          english,
          russian,
          definition,
          partOfSpeech,
          example,
          ipa: ipa.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error ?? "Could not save word.");
        return;
      }
      setEditorOpen(false);
      await loadWords();
    } catch {
      setFormError("Network error while saving word.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (w: WordRow) => {
    setWords((prev) => prev.filter((item) => item.id !== w.id));
    await fetch(`/api/words/${w.id}`, { method: "DELETE" }).catch(
      () => undefined
    );
    loadWords();
  };

  const handleCycleStatus = async (w: WordRow) => {
    const next: LearningStatus =
      w.status === "new"
        ? "learning"
        : w.status === "learning"
        ? "known"
        : "new";
    setWords((prev) =>
      prev.map((item) => (item.id === w.id ? { ...item, status: next } : item))
    );
    await fetch(`/api/words/${w.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: next }),
    }).catch(() => undefined);
    loadWords();
  };

  const handleImportCSV = async (e: React.FormEvent) => {
    e.preventDefault();
    setImportError("");
    setImportStatus("");
    setImporting(true);
    try {
      const res = await fetch("/api/words/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ csv: csvText }),
      });
      const data = await res.json();
      if (!res.ok) {
        setImportError(data.error ?? "Could not import CSV.");
        return;
      }
      setImportStatus(
        `Imported ${data.importedCount} word${
          data.importedCount === 1 ? "" : "s"
        }${
          data.skippedDuplicates
            ? ` (${data.skippedDuplicates} duplicates skipped)`
            : ""
        }.`
      );
      await loadWords();
    } catch {
      setImportError("Network error during import.");
    } finally {
      setImporting(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvText(reader.result);
      }
    };
    reader.readAsText(file);
  };

  return (
    <PageTransition className="mx-auto w-full max-w-[980px] px-8 py-12">
      <div className="flex items-end justify-between gap-6 border-b border-border pb-8">
        <div>
          <h1 className="font-serif text-[40px] font-medium leading-tight tracking-[-0.02em] text-text">
            Word list
          </h1>
          <p className="mt-1.5 text-[14px] text-text-muted tabular-nums">
            {summary.total} total · {summary.new} new · {summary.learning}{" "}
            learning · {summary.known} known
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setImportError("");
              setImportStatus("");
              setImportOpen(true);
            }}
            className="inline-flex h-10 items-center gap-2 rounded-[10px] border border-border-strong bg-surface-elevated px-4 text-[14px] font-medium text-text transition-colors hover:bg-surface"
          >
            <Upload className="h-4 w-4 stroke-[1.75]" />
            <span>Import CSV</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-accent px-4 text-[14px] font-medium text-accent-fg transition-opacity hover:opacity-90"
          >
            <Plus className="h-4 w-4 stroke-[2]" />
            <span>Add word</span>
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="mt-6 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-text-subtle" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search English, Russian, or definition…"
            className="h-10 w-full rounded-[10px] border border-border bg-surface-elevated pl-10 pr-4 text-[14px] text-text placeholder:text-text-subtle focus:border-text focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 rounded-[10px] border border-border bg-surface-elevated px-3.5 text-[14px] text-text focus:border-text focus:outline-none"
        >
          <option value="all">All statuses</option>
          <option value="new">New</option>
          <option value="learning">Learning</option>
          <option value="known">Known</option>
        </select>

        <select
          aria-label="Filter by part of speech"
          value={posFilter}
          onChange={(e) => setPosFilter(e.target.value)}
          className="h-10 rounded-[10px] border border-border bg-surface-elevated px-3.5 text-[14px] text-text focus:border-text focus:outline-none"
        >
          <option value="all">All parts</option>
          <option value="noun">Noun</option>
          <option value="verb">Verb</option>
          <option value="adjective">Adjective</option>
          <option value="adverb">Adverb</option>
        </select>
      </div>

      {/* Word table */}
      <div className="mt-6 overflow-hidden rounded-[12px] border border-border bg-surface-elevated">
        <div className="grid grid-cols-[190px_220px_1fr_104px_76px] items-center gap-4 border-b border-border bg-surface/60 px-5 py-3 text-[11px] font-medium uppercase tracking-[0.09em] text-text-subtle">
          <span>Word</span>
          <span>Russian</span>
          <span>Definition</span>
          <span>Status</span>
          <span className="text-right">Actions</span>
        </div>

        {loading && words.length === 0 ? (
          <div className="flex items-center justify-center py-16 text-[14px] text-text-subtle">
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Loading words…
          </div>
        ) : words.length === 0 ? (
          <div className="py-16 text-center text-[14px] text-text-muted">
            No matching words found. Try clearing filters or adding a new word.
          </div>
        ) : (
          <div>
            {words.map((w, idx) => (
              <div
                key={w.id}
                className={`grid grid-cols-[190px_220px_1fr_104px_76px] items-center gap-4 px-5 py-3.5 transition-colors hover:bg-surface/40 ${
                  idx > 0 ? "border-t border-border" : ""
                }`}
              >
                <div className="min-w-0">
                  <p className="truncate font-serif text-[19px] font-medium text-text">
                    {w.english}
                  </p>
                  <p className="truncate text-[11px] text-text-subtle">
                    {w.partOfSpeech}
                    {w.ipa ? ` · ${w.ipa}` : ""}
                  </p>
                </div>

                <p className="truncate text-[14px] text-text">{w.russian}</p>
                <p className="truncate text-[13px] text-text-muted">
                  {w.definition}
                </p>

                <div>
                  <button
                    type="button"
                    onClick={() => handleCycleStatus(w)}
                    title="Click to cycle status"
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize transition-opacity hover:opacity-80 ${STATUS_BADGE[w.status]}`}
                  >
                    {w.status}
                  </button>
                </div>

                <div className="flex items-center justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => openEditModal(w)}
                    aria-label={`Edit ${w.english}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-subtle transition-colors hover:bg-surface hover:text-text"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(w)}
                    aria-label={`Delete ${w.english}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-subtle transition-colors hover:bg-incorrect-bg hover:text-incorrect"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit modal */}
      <AnimatePresence>
        {editorOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-6 backdrop-blur-[1px]"
            onClick={() => setEditorOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[520px] rounded-[12px] border border-border bg-surface-elevated p-7"
            >
              <div className="mb-5 flex items-center justify-between">
                <h2 className="font-serif text-[26px] font-medium text-text">
                  {editingWord ? "Edit word" : "Add a new word"}
                </h2>
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-subtle hover:bg-surface hover:text-text"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleSaveWord} className="flex flex-col gap-3.5">
                <div className="grid grid-cols-[1fr_140px] gap-3">
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-text-muted">
                      English word *
                    </label>
                    <input
                      required
                      value={english}
                      onChange={(e) => setEnglish(e.target.value)}
                      placeholder="serendipity"
                      className="h-10 w-full rounded-[10px] border border-border bg-bg px-3 text-[14px] text-text focus:border-text focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-text-muted">
                      Part of speech
                    </label>
                    <select
                      value={partOfSpeech}
                      onChange={(e) =>
                        setPartOfSpeech(e.target.value as PartOfSpeech)
                      }
                      className="h-10 w-full rounded-[10px] border border-border bg-bg px-3 text-[14px] text-text focus:border-text focus:outline-none"
                    >
                      <option value="noun">noun</option>
                      <option value="verb">verb</option>
                      <option value="adjective">adjective</option>
                      <option value="adverb">adverb</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-medium text-text-muted">
                    Russian translation(s) *
                  </label>
                  <input
                    required
                    value={russian}
                    onChange={(e) => setRussian(e.target.value)}
                    placeholder="счастливая случайность"
                    className="h-10 w-full rounded-[10px] border border-border bg-bg px-3 text-[14px] text-text focus:border-text focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[12px] font-medium text-text-muted">
                    English definition *
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={definition}
                    onChange={(e) => setDefinition(e.target.value)}
                    placeholder="Finding valuable things by chance."
                    className="w-full rounded-[10px] border border-border bg-bg px-3 py-2 text-[14px] text-text focus:border-text focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-[1fr_160px] gap-3">
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-text-muted">
                      Example sentence
                    </label>
                    <input
                      value={example}
                      onChange={(e) => setExample(e.target.value)}
                      placeholder="Meeting her there was pure serendipity."
                      className="h-10 w-full rounded-[10px] border border-border bg-bg px-3 text-[14px] text-text focus:border-text focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[12px] font-medium text-text-muted">
                      IPA (optional)
                    </label>
                    <input
                      value={ipa}
                      onChange={(e) => setIpa(e.target.value)}
                      placeholder="/ˌserənˈdɪpəti/"
                      className="h-10 w-full rounded-[10px] border border-border bg-bg px-3 font-mono text-[12px] text-text focus:border-text focus:outline-none"
                    />
                  </div>
                </div>

                {formError && (
                  <p className="rounded-[8px] border border-incorrect-border bg-incorrect-bg px-3 py-2 text-[13px] text-incorrect">
                    {formError}
                  </p>
                )}

                <div className="mt-2 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setEditorOpen(false)}
                    className="h-10 rounded-[10px] border border-border-strong px-4 text-[14px] font-medium text-text hover:bg-surface"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-accent px-5 text-[14px] font-medium text-accent-fg hover:opacity-90 disabled:opacity-60"
                  >
                    {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{editingWord ? "Save changes" : "Add word"}</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* CSV Import Modal */}
      <AnimatePresence>
        {importOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-6 backdrop-blur-[1px]"
            onClick={() => setImportOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[560px] rounded-[12px] border border-border bg-surface-elevated p-7"
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-serif text-[26px] font-medium text-text">
                  Import from CSV
                </h2>
                <button
                  type="button"
                  onClick={() => setImportOpen(false)}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-text-subtle hover:bg-surface hover:text-text"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="mb-4 text-[13px] leading-[1.55] text-text-muted">
                Columns: <code className="font-mono">english, russian, definition</code>{" "}
                (optional: <code className="font-mono">partOfSpeech, example, ipa</code>).
                Duplicates are skipped automatically.
              </p>

              <form onSubmit={handleImportCSV} className="flex flex-col gap-3.5">
                <label className="inline-flex w-fit cursor-pointer items-center gap-2 rounded-[8px] border border-border-strong bg-bg px-3.5 py-2 text-[13px] font-medium text-text hover:bg-surface">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Choose .csv file</span>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>

                <textarea
                  rows={7}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="w-full rounded-[10px] border border-border bg-bg p-3 font-mono text-[12px] leading-[1.6] text-text focus:border-text focus:outline-none"
                />

                {importError && (
                  <p className="rounded-[8px] border border-incorrect-border bg-incorrect-bg px-3 py-2 text-[13px] text-incorrect">
                    {importError}
                  </p>
                )}

                {importStatus && (
                  <p className="inline-flex items-center gap-2 rounded-[8px] border border-correct-border bg-correct-bg px-3 py-2 text-[13px] text-correct">
                    <Check className="h-4 w-4" />
                    <span>{importStatus}</span>
                  </p>
                )}

                <div className="mt-1 flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setImportOpen(false)}
                    className="h-10 rounded-[10px] border border-border-strong px-4 text-[14px] font-medium text-text hover:bg-surface"
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={importing}
                    className="inline-flex h-10 items-center gap-2 rounded-[10px] bg-accent px-5 text-[14px] font-medium text-accent-fg hover:opacity-90 disabled:opacity-60"
                  >
                    {importing && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>Import words</span>
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </PageTransition>
  );
}
