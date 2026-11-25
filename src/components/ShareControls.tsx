import { useRef, useState } from 'react';
import { encodeHash } from '../domain/profileStore';
import { ProfilesStateSchema } from '../domain/schemas';
import type { ProfilesState } from '../domain/types';
import { Button, fieldClass } from './ui';

interface Props {
  state: ProfilesState;
  onImport(state: ProfilesState): void;
}

export default function ShareControls({ state, onImport }: Props) {
  const [link, setLink] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const empty = state.profiles.length === 0;

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'whatsmykeybind-profiles.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const importFile = async (file: File) => {
    try {
      const parsed = ProfilesStateSchema.safeParse(JSON.parse(await file.text()));
      if (!parsed.success) throw new Error('not a WhatsMyKeybind export');
      onImport(parsed.data);
      setMessage(`Imported ${parsed.data.profiles.length} profile(s).`);
    } catch (err) {
      setMessage(`Import failed: ${err instanceof Error ? err.message : 'unreadable file'}.`);
    }
  };

  const makeLink = async () => {
    const url = `${location.origin}${location.pathname}${encodeHash(state)}`;
    setLink(url);
    try {
      await navigator.clipboard.writeText(url);
      setMessage('Link copied to the clipboard.');
    } catch {
      setMessage('Copy the link below.');
    }
  };

  return (
    <div className="space-y-2 text-sm">
      <div className="flex flex-wrap gap-2">
        <Button onClick={makeLink} disabled={empty}>
          Create share link
        </Button>
        <Button onClick={exportJson} disabled={empty}>
          Export JSON
        </Button>
        <Button onClick={() => fileRef.current?.click()}>Import JSON</Button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          aria-label="Import profiles from a JSON file"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void importFile(f);
            e.target.value = '';
          }}
        />
      </div>
      {link && (
        <label className="block">
          Share link
          <input readOnly className={`${fieldClass} font-mono text-xs`} value={link} onFocus={(e) => e.target.select()} />
        </label>
      )}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
