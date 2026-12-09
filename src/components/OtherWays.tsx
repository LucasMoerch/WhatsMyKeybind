// The legend's answer when no key types the symbol: the tools the computer has
// anyway. The copy button under every answer covers the rest.
import { noKeyLine, otherWays, type Part } from '../domain/otherWays';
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

export function OtherWays({ char, os, name, missingIsoKey }: { char: string; os: OS; name?: string; missingIsoKey?: boolean }) {
  const ways = otherWays(char, os, name);
  return (
    <div className="flex flex-col gap-4">
      <p className="m-0 font-ui text-base">{noKeyLine(char, missingIsoKey)}</p>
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
              {w.note && <span className="font-ui text-xs text-faint">{w.note}</span>}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
