// The keyboards and symbols that get pages of their own. Deliberately short: a page
// per layout for all 510 layouts would be hundreds of near-identical pages for
// layouts almost nobody searches for, which search engines treat as thin content.
// These cover the Latin-script keyboards most people type on and the symbols
// people actually go looking for.
import type { OS } from '../../src/domain/types';

export interface Keyboard {
  slug: string;
  /** As it reads after "a" or "an": "German", "English (UK)". */
  name: string;
  article: 'a' | 'an';
  /** Layout id per computer. A computer is left out when no data matches the keyboard people mean. */
  ids: Partial<Record<OS, string>>;
}

export const KEYBOARDS: readonly Keyboard[] = [
  { slug: 'us', name: 'English (US)', article: 'an', ids: { windows: 'windows-en', macos: 'macos-en', linux: 'linux-us' } },
  { slug: 'uk', name: 'English (UK)', article: 'an', ids: { windows: 'windows-en-gb', macos: 'macos-en-gb', linux: 'linux-gb' } },
  { slug: 'us-international', name: 'US International', article: 'a', ids: { windows: 'windows-en-extended', macos: 'macos-en-extended-var', linux: 'linux-us-intl' } },
  { slug: 'german', name: 'German', article: 'a', ids: { windows: 'windows-de', macos: 'macos-de', linux: 'linux-de' } },
  { slug: 'french', name: 'French', article: 'a', ids: { windows: 'windows-fr', macos: 'macos-fr', linux: 'linux-fr' } },
  { slug: 'spanish', name: 'Spanish', article: 'a', ids: { windows: 'windows-es', macos: 'macos-es-extended', linux: 'linux-es' } },
  { slug: 'latin-american', name: 'Latin American', article: 'a', ids: { windows: 'windows-es-419', linux: 'linux-latam' } },
  { slug: 'italian', name: 'Italian', article: 'an', ids: { windows: 'windows-it', macos: 'macos-it', linux: 'linux-it' } },
  { slug: 'portuguese', name: 'Portuguese', article: 'a', ids: { windows: 'windows-pt-pt', macos: 'macos-pt-pt', linux: 'linux-pt' } },
  { slug: 'brazilian', name: 'Brazilian (ABNT2)', article: 'a', ids: { windows: 'windows-pt-var', macos: 'macos-pt-extended', linux: 'linux-br' } },
  { slug: 'swiss-german', name: 'Swiss German', article: 'a', ids: { windows: 'windows-de-ch', macos: 'macos-de-ch', linux: 'linux-ch' } },
  { slug: 'swiss-french', name: 'Swiss French', article: 'a', ids: { windows: 'windows-fr-ch', macos: 'macos-fr-ch' } },
  { slug: 'belgian', name: 'Belgian', article: 'a', ids: { windows: 'windows-fr-be', macos: 'macos-fr-be', linux: 'linux-be' } },
  { slug: 'canadian-french', name: 'Canadian French', article: 'a', ids: { windows: 'windows-fr-ca-var', macos: 'macos-fr-ca', linux: 'linux-ca' } },
  { slug: 'danish', name: 'Danish', article: 'a', ids: { windows: 'windows-da', macos: 'macos-da', linux: 'linux-dk' } },
  { slug: 'norwegian', name: 'Norwegian', article: 'a', ids: { windows: 'windows-nb', macos: 'macos-nb', linux: 'linux-no' } },
  { slug: 'swedish', name: 'Swedish', article: 'a', ids: { windows: 'windows-sv', macos: 'macos-sv', linux: 'linux-se' } },
  { slug: 'finnish', name: 'Finnish', article: 'a', ids: { windows: 'windows-fi', macos: 'macos-fi', linux: 'linux-fi' } },
  { slug: 'icelandic', name: 'Icelandic', article: 'an', ids: { windows: 'windows-is', macos: 'macos-is', linux: 'linux-is' } },
  { slug: 'polish', name: 'Polish', article: 'a', ids: { windows: 'windows-pl-extended', macos: 'macos-pl-extended', linux: 'linux-pl' } },
  { slug: 'czech', name: 'Czech', article: 'a', ids: { windows: 'windows-cs', macos: 'macos-cs', linux: 'linux-cz' } },
  { slug: 'hungarian', name: 'Hungarian', article: 'a', ids: { windows: 'windows-hu', macos: 'macos-hu', linux: 'linux-hu' } },
  { slug: 'turkish', name: 'Turkish', article: 'a', ids: { windows: 'windows-tr', macos: 'macos-tr-qwerty-var', linux: 'linux-tr' } },
];

export interface SymbolPage {
  slug: string;
  /** One character, or a pair people look for together, like { and }. */
  chars: string[];
  /** Plain name, as used in a sentence: "the at sign". */
  name: string;
  /** Short form for titles and link text. */
  short: string;
}

export const SYMBOLS: readonly SymbolPage[] = [
  { slug: 'at-sign', chars: ['@'], name: 'the at sign', short: '@' },
  { slug: 'hash', chars: ['#'], name: 'the hash sign', short: '#' },
  { slug: 'dollar-sign', chars: ['$'], name: 'the dollar sign', short: '$' },
  { slug: 'euro-sign', chars: ['€'], name: 'the euro sign', short: '€' },
  { slug: 'pound-sign', chars: ['£'], name: 'the pound sign', short: '£' },
  { slug: 'yen-sign', chars: ['¥'], name: 'the yen sign', short: '¥' },
  { slug: 'backslash', chars: ['\\'], name: 'a backslash', short: '\\' },
  { slug: 'pipe', chars: ['|'], name: 'the pipe (vertical bar)', short: '|' },
  { slug: 'tilde', chars: ['~'], name: 'a tilde', short: '~' },
  { slug: 'caret', chars: ['^'], name: 'a caret', short: '^' },
  { slug: 'backtick', chars: ['`'], name: 'a backtick (grave accent)', short: '`' },
  { slug: 'curly-brackets', chars: ['{', '}'], name: 'curly brackets', short: '{ }' },
  { slug: 'square-brackets', chars: ['[', ']'], name: 'square brackets', short: '[ ]' },
  { slug: 'angle-brackets', chars: ['<', '>'], name: 'less-than and greater-than signs', short: '< >' },
  { slug: 'ampersand', chars: ['&'], name: 'an ampersand', short: '&' },
  { slug: 'underscore', chars: ['_'], name: 'an underscore', short: '_' },
  { slug: 'double-quote', chars: ['"'], name: 'a double quote', short: '"' },
  { slug: 'apostrophe', chars: ["'"], name: 'a straight apostrophe', short: "'" },
  { slug: 'section-sign', chars: ['§'], name: 'the section sign', short: '§' },
  { slug: 'degree-sign', chars: ['°'], name: 'the degree sign', short: '°' },
  { slug: 'superscript-two', chars: ['²'], name: 'a superscript two (squared)', short: '²' },
  { slug: 'one-half', chars: ['½'], name: 'the one half fraction', short: '½' },
  { slug: 'inverted-question-mark', chars: ['¿'], name: 'an inverted question mark', short: '¿' },
  { slug: 'inverted-exclamation-mark', chars: ['¡'], name: 'an inverted exclamation mark', short: '¡' },
  { slug: 'copyright-sign', chars: ['©'], name: 'the copyright sign', short: '©' },
  { slug: 'registered-sign', chars: ['®'], name: 'the registered sign', short: '®' },
  { slug: 'trademark-sign', chars: ['™'], name: 'the trademark sign', short: '™' },
  { slug: 'en-dash', chars: ['–'], name: 'an en dash', short: '–' },
  { slug: 'em-dash', chars: ['—'], name: 'an em dash', short: '—' },
  { slug: 'ellipsis', chars: ['…'], name: 'an ellipsis', short: '…' },
  { slug: 'guillemets', chars: ['«', '»'], name: 'guillemets (angle quotes)', short: '« »' },
  { slug: 'bullet', chars: ['•'], name: 'a bullet point', short: '•' },
  { slug: 'curly-quotes', chars: ['“', '”'], name: 'curly quotes', short: '“ ”' },
  { slug: 'not-equal-sign', chars: ['≠'], name: 'the not equal sign', short: '≠' },
  { slug: 'right-arrow', chars: ['→'], name: 'a right arrow', short: '→' },
  { slug: 'infinity', chars: ['∞'], name: 'the infinity sign', short: '∞' },
  { slug: 'less-than-or-equal', chars: ['≤'], name: 'the less than or equal to sign', short: '≤' },
  { slug: 'greater-than-or-equal', chars: ['≥'], name: 'the greater than or equal to sign', short: '≥' },
  { slug: 'approximately-equal', chars: ['≈'], name: 'the approximately equal sign', short: '≈' },
  { slug: 'square-root', chars: ['√'], name: 'the square root sign', short: '√' },
  { slug: 'pi', chars: ['π'], name: 'pi', short: 'π' },
  { slug: 'sum-sign', chars: ['∑'], name: 'the sum sign (sigma)', short: '∑' },
  { slug: 'micro-sign', chars: ['µ'], name: 'the micro sign', short: 'µ' },
  { slug: 'per-mille', chars: ['‰'], name: 'the per mille sign', short: '‰' },
  { slug: 'superscript-three', chars: ['³'], name: 'a superscript three (cubed)', short: '³' },
  { slug: 'one-quarter', chars: ['¼'], name: 'the one quarter fraction', short: '¼' },
  { slug: 'three-quarters', chars: ['¾'], name: 'the three quarters fraction', short: '¾' },
  { slug: 'multiplication-sign', chars: ['×'], name: 'the multiplication sign', short: '×' },
  { slug: 'division-sign', chars: ['÷'], name: 'the division sign', short: '÷' },
  { slug: 'plus-minus', chars: ['±'], name: 'the plus-minus sign', short: '±' },
  { slug: 'e-acute', chars: ['é'], name: 'é (e with an acute accent)', short: 'é' },
  { slug: 'e-grave', chars: ['è'], name: 'è (e with a grave accent)', short: 'è' },
  { slug: 'a-grave', chars: ['à'], name: 'à (a with a grave accent)', short: 'à' },
  { slug: 'n-tilde', chars: ['ñ'], name: 'ñ (n with a tilde)', short: 'ñ' },
  { slug: 'c-cedilla', chars: ['ç'], name: 'ç (c with a cedilla)', short: 'ç' },
  { slug: 'u-umlaut', chars: ['ü'], name: 'ü (u with an umlaut)', short: 'ü' },
  { slug: 'o-umlaut', chars: ['ö'], name: 'ö (o with an umlaut)', short: 'ö' },
  { slug: 'a-umlaut', chars: ['ä'], name: 'ä (a with an umlaut)', short: 'ä' },
  { slug: 'o-slash', chars: ['ø'], name: 'ø (o with a stroke)', short: 'ø' },
  { slug: 'a-ring', chars: ['å'], name: 'å (a with a ring)', short: 'å' },
  { slug: 'ae', chars: ['æ'], name: 'æ (the ae ligature)', short: 'æ' },
];

export const OS_ORDER: readonly OS[] = ['windows', 'macos', 'linux'];
export const OS_NAME: Record<OS, string> = { windows: 'Windows', macos: 'Mac', linux: 'Linux' };
