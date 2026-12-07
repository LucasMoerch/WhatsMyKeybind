import type { OS, PhysicalShape } from '../../src/domain/types';

const ANSI_LOCALES = new Set(['ko', 'th', 'he', 'ar', 'fa', 'en-CA', 'en-AU', 'en-IN', 'en-US']);

/** Profile form hint only. See SPEC.md 3.2. */
export function defaultShapeFor(os: OS, locale: string, region: string | null, variantOrId: string | null, keyCodes: readonly string[] = []): PhysicalShape {
  const lang = locale.split('-')[0] ?? locale;
  if (lang === 'ja' || lang === 'jp') return 'jis';
  // Only Brazilian ABNT2 layouts type on the extra key left of right Shift outside Japan.
  if (keyCodes.includes('IntlRo')) return 'abnt';
  if (lang === 'zh') return 'ansi';
  const tag = region ? `${lang}-${region}` : lang;
  if (ANSI_LOCALES.has(tag) || ANSI_LOCALES.has(lang)) return 'ansi';
  if (lang === 'en' && (!region || region === 'US')) return 'ansi';
  if (lang === 'en' && variantOrId && /dvorak|colemak/.test(variantOrId)) return 'ansi';
  void os;
  return 'iso';
}
