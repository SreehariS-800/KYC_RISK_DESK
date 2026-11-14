// Showing and adding documents.
// A document is either a bundled sample (a file in public/sample-docs)
// or a file picked from the device (kept in IndexedDB in this browser).

import { useEffect, useRef, useState } from 'react';
import type { DocRef, DocSlot } from '../types.ts';
import { sampleDoc } from '../logic/application.ts';
import { loadFile, saveFile } from '../storage/files.ts';
import { now } from '../storage/store.ts';
import { Button } from './kit.tsx';

// Gives back an address the browser can show for this document.
export function useDocUrl(doc: DocRef): string | undefined {
  const [url, setUrl] = useState<string | undefined>(
    doc.source === 'sample' && doc.url ? new URL(doc.url, document.baseURI).href : undefined,
  );
  useEffect(() => {
    if (doc.source !== 'upload') return;
    let objectUrl: string | undefined;
    let cancelled = false;
    loadFile(doc.id).then((blob) => {
      if (!blob || cancelled) return;
      objectUrl = URL.createObjectURL(blob);
      setUrl(objectUrl);
    });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [doc.id, doc.source]);
  return url;
}

// A small preview of one document. Click to open it full size in a new tab.
export function DocThumb({ doc, size = 'md' }: { doc: DocRef; size?: 'sm' | 'md' }) {
  const url = useDocUrl(doc);
  const isImage = doc.mime.startsWith('image/');
  const box = size === 'sm' ? 'h-20 w-16' : 'h-44 w-32';
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="group inline-block text-left"
      title="Open in a new tab"
    >
      <span className={`flex ${box} items-center justify-center overflow-hidden rounded border border-line bg-paper`}>
        {url && isImage ? (
          <img src={url} alt={doc.name} className="h-full w-full object-cover object-top" />
        ) : (
          <span className="px-1 text-center text-[11px] font-semibold text-ink-soft">{doc.mime.includes('pdf') ? 'PDF' : 'File'}</span>
        )}
      </span>
      <span className="mt-1 block max-w-32 truncate text-[12px] text-ink-soft group-hover:text-stamp">
        {doc.name}
      </span>
      <span className="block text-[11px] text-ink-soft/80">{doc.source === 'sample' ? 'Sample document' : 'Uploaded from device'}</span>
    </a>
  );
}

// The upload control for one document slot on the merchant form.
export function DocSlotInput({
  caseId,
  slot,
  docs,
  onChange,
}: {
  caseId: string;
  slot: DocSlot;
  docs: DocRef[];
  onChange: (docs: DocRef[]) => void;
}) {
  const picker = useRef<HTMLInputElement>(null);

  async function pickFile(file: File | undefined) {
    if (!file) return;
    const id = `${caseId}-${slot}-${Date.now()}`;
    await saveFile(id, file);
    onChange([...docs, { id, name: file.name, source: 'upload', mime: file.type || 'application/octet-stream', addedAt: now() }]);
  }

  return (
    <div>
      {docs.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-3">
          {docs.map((doc) => (
            <li key={doc.id} className="flex items-start gap-1">
              <DocThumb doc={doc} size="sm" />
              <button
                type="button"
                aria-label={`Remove ${doc.name}`}
                className="rounded px-1 text-ink-soft hover:bg-no-soft hover:text-no"
                onClick={() => onChange(docs.filter((d) => d.id !== doc.id))}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2">
        {!docs.some((d) => d.source === 'sample') && (
          <Button variant={docs.length === 0 ? 'primary' : 'plain'} size="sm" onClick={() => onChange([...docs, sampleDoc(slot, now())])}>
            Use sample document
          </Button>
        )}
        <Button variant="quiet" size="sm" onClick={() => picker.current?.click()}>Choose a file from this device</Button>
        <input
          ref={picker}
          type="file"
          accept="image/*,application/pdf"
          className="hidden"
          onChange={(e) => {
            void pickFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
      </div>
    </div>
  );
}
