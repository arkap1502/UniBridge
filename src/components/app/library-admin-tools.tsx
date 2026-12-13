"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Icon } from "@/components/app/icons";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { RequestError, postJson } from "@/lib/client/api";

const REASONS = ["ADDED", "LOST", "DAMAGED", "CORRECTION", "IMPORTED", "ISSUED", "RETURNED"] as const;

export function StockAdjustForm({
  books,
}: {
  books: { id: string; title: string; totalCopies: number }[];
}) {
  const router = useRouter();
  const [bookId, setBookId] = useState(books[0]?.id ?? "");
  const [reason, setReason] = useState<(typeof REASONS)[number]>("ADDED");
  const [changeQty, setChangeQty] = useState("1");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const selected = books.find((book) => book.id === bookId);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!bookId) return;
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const result = await postJson<{ previousStock: number; newStock: number }>(
        `/api/v1/college/library/books/${bookId}/stock`,
        { reason, changeQty: Number(changeQty), note: note.trim() || undefined },
      );
      setDone(`Stock changed from ${result.previousStock} to ${result.newStock} copies.`);
      setNote("");
      router.refresh();
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not adjust stock.");
    } finally {
      setBusy(false);
    }
  }

  if (books.length === 0) {
    return <p className="text-[11.5px] text-slate-ink">Add a book before you adjust stock.</p>;
  }

  return (
    <form onSubmit={submit} className="space-y-2.5">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {done ? <Alert tone="success">{done}</Alert> : null}

      <label className="block">
        <span className="mb-1 block text-[11px] font-semibold text-ink">Book</span>
        <select
          value={bookId}
          onChange={(event) => setBookId(event.target.value)}
          className="h-9 w-full rounded-lg border border-line bg-white px-2.5 text-[12px] text-ink outline-none focus:border-teal"
        >
          {books.map((book) => (
            <option key={book.id} value={book.id}>
              {book.title} ({book.totalCopies} copies)
            </option>
          ))}
        </select>
      </label>

      <div className="grid gap-2 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold text-ink">Reason</span>
          <select
            value={reason}
            onChange={(event) => setReason(event.target.value as (typeof REASONS)[number])}
            className="h-9 w-full rounded-lg border border-line bg-white px-2.5 text-[12px] text-ink outline-none focus:border-teal"
          >
            {REASONS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-semibold text-ink">Change (use - to remove)</span>
          <input
            type="number"
            value={changeQty}
            onChange={(event) => setChangeQty(event.target.value)}
            className="h-9 w-full rounded-lg border border-line bg-white px-2.5 text-[12px] text-ink outline-none focus:border-teal"
          />
        </label>
      </div>

      <label className="block">
        <span className="mb-1 block text-[11px] font-semibold text-ink">Note (optional)</span>
        <input
          value={note}
          maxLength={300}
          onChange={(event) => setNote(event.target.value)}
          placeholder="e.g. annual stock verification"
          className="h-9 w-full rounded-lg border border-line bg-white px-2.5 text-[12px] text-ink outline-none focus:border-teal"
        />
      </label>

      {selected ? (
        <p className="text-[10.5px] text-slate-ink">
          New total: {selected.totalCopies + Number(changeQty || 0)} copies
        </p>
      ) : null}

      <Button type="submit" disabled={busy} className="w-full justify-center">
        {busy ? "Saving…" : "Adjust stock"}
      </Button>
    </form>
  );
}

type Preview = {
  valid: { row: number; title: string; totalCopies: number }[];
  errors: { row: number; message: string }[];
  duplicates: { row: number; message: string }[];
};

export function CsvImportPanel() {
  const router = useRouter();
  const [csv, setCsv] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function send(commit: boolean) {
    setBusy(true);
    setError(null);
    setDone(null);
    try {
      const result = await postJson<Preview>("/api/v1/college/library/import", {
        csv,
        commit,
      });
      setPreview(result);
      if (commit) {
        setDone(`${result.valid.length} titles imported.`);
        setCsv("");
        setPreview(null);
        router.refresh();
      }
    } catch (caught) {
      setError(caught instanceof RequestError ? caught.message : "Could not read the CSV.");
    } finally {
      setBusy(false);
    }
  }

  async function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 200 * 1024) {
      setError("Keep the CSV under 200 KB.");
      return;
    }
    setCsv(await file.text());
    setPreview(null);
    setDone(null);
  }

  return (
    <div className="space-y-2.5">
      {error ? <Alert tone="error">{error}</Alert> : null}
      {done ? <Alert tone="success">{done}</Alert> : null}

      <input
        type="file"
        accept=".csv,text/csv"
        onChange={chooseFile}
        className="block w-full text-[11.5px] text-slate-ink file:mr-2 file:rounded-lg file:border-0 file:bg-teal-tint file:px-2.5 file:py-1.5 file:text-[11px] file:font-semibold file:text-teal-deep"
      />

      <textarea
        value={csv}
        onChange={(event) => {
          setCsv(event.target.value);
          setPreview(null);
        }}
        rows={5}
        maxLength={200_000}
        placeholder={"title,author,isbn,category,shelf_location,subject,semester,total_copies\nDatabase Systems,Elmasri,9780133970777,Computer Science,A1,DBMS,4,5"}
        className="w-full rounded-lg border border-line bg-white px-2.5 py-2 font-mono text-[10.5px] text-ink outline-none focus:border-teal"
      />

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={busy || csv.trim().length === 0}
          onClick={() => send(false)}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-[11px] font-semibold text-ink hover:bg-mist disabled:opacity-50"
        >
          <Icon name="search" className="h-3 w-3" /> {busy ? "Checking…" : "Preview"}
        </button>
        {preview && preview.valid.length > 0 ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => send(true)}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-teal px-2.5 text-[11px] font-semibold text-white hover:bg-teal-deep disabled:opacity-50"
          >
            <Icon name="upload" className="h-3 w-3" /> Import {preview.valid.length} rows
          </button>
        ) : null}
      </div>

      {preview ? (
        <div className="space-y-2 text-[11px]">
          <p className="font-semibold text-ink">
            {preview.valid.length} valid · {preview.errors.length} invalid ·{" "}
            {preview.duplicates.length} duplicate
          </p>
          <ul className="max-h-[140px] space-y-0.5 overflow-y-auto rounded-lg bg-mist/60 p-2">
            {preview.valid.map((row) => (
              <li key={`v-${row.row}`} className="text-slate-ink">
                Row {row.row}: {row.title} · {row.totalCopies} copies
              </li>
            ))}
            {preview.errors.map((row) => (
              <li key={`e-${row.row}`} className="text-danger">
                Row {row.row}: {row.message}
              </li>
            ))}
            {preview.duplicates.map((row) => (
              <li key={`d-${row.row}`} className="text-[#92400e]">
                Row {row.row}: {row.message}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
