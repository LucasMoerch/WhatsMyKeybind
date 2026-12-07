// The legend's answer when no key types the symbol: the tools the computer has
// anyway, and a copy button, which is often all anyone wants.
import { useState } from 'react';
import { otherWays, type Part } from '../domain/otherWays';
import type { OS } from '../domain/types';

function Keys({ part }: { part: Part }) {
  if ('text' in part) return <>{part.text}</>;
  const keys = 'keys' in part ? part.keys : part.typed;
  return (
    <span className="whitespace-nowrap">
      {keys.map((k, i) => (
        <span key={i}>
          {'keys' in part && i > 0 && ' + '}
          <kbd className="keytoken font-ui text-[13px] font-semibold">{k}</kbd>
        </span>
      ))}
    </span>
  );
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // No clipboard permission (old browser, or not https): select it so Ctrl+C works.
    return false;
  }
}

export function OtherWays({ char, os, name }: { char: string; os: OS; name?: string }) {
  const ways = otherWays(char, os, name);
  const [copied, setCopied] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 font-ui text-base">Your keyboard has no key for {char}. Other ways to get it:</p>
      <ol aria-label={`Other ways to type ${char}`} className="m-0 flex list-none flex-col gap-4 p-0">
        {ways.map((w, i) => (
          <li key={w.id} className="flex items-start gap-3.5">
            <span className="font-hand text-[34px] leading-none font-bold text-mark" aria-hidden="true">
              {i + 1}
            </span>
            <span className="flex flex-col gap-1">
              <span className="text-[22px] leading-tight">{w.title}</span>
              <span className="font-ui text-sm leading-7">
                {w.how.map((p, j) => (
                  <Keys key={j} part={p} />
                ))}
              </span>
              {w.note && <span className="font-ui text-xs opacity-80">{w.note}</span>}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex flex-wrap items-center gap-3 border-t border-dashed border-ink pt-4">
        <button
          type="button"
          onClick={() => {
            void copy(char).then((ok) => {
              setFailed(!ok);
              setCopied(ok ? char : null);
            });
          }}
          className="rounded-lg bg-ink px-4 py-2 font-ui text-sm font-semibold text-legend hover:bg-mark"
        >
          Copy {char}
        </button>
        <span role="status" className="font-hand text-2xl font-bold text-mark">
          {copied === char ? 'Copied! Now paste it.' : ''}
        </span>
        {failed && (
          <span className="font-ui text-sm">
            Copy it from here: <span className="select-all font-fell text-2xl">{char}</span>
          </span>
        )}
      </div>
    </div>
  );
}
