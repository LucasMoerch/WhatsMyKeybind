// "Key not working?": the keyboard problems people search for, and how to fix them
// on each computer. Only fixes that the system's own documentation (Microsoft,
// Apple, GNOME, KDE, and the laptop makers for Fn Lock) or the layout data in
// public/data backs up. Where something depends on the laptop or the app, the
// text says so instead of pretending it always works. Checked in December 2026.
import type { OS } from '../../src/domain/types';
import type { Group } from './shortcuts';

export interface Fix {
  slug: string;
  /** The symptom, as people describe it. Reads after nothing: "Keyboard typing the wrong letters or symbols". */
  problem: string;
  /** Short name for lists. */
  name: string;
  /** One sentence on why it happens, the same on every computer. */
  cause: string;
  /** The problem is about which symbol comes out, so the map on the home page helps too. */
  symbols?: boolean;
  /** A computer this problem doesn't exist on gets no page. */
  os: Partial<Record<OS, { groups: Group[]; notes?: string[] }>>;
}

// Signs that tell which layout got switched on. Read from the layout files in
// public/data (Windows and Mac from CLDR, Linux from xkeyboard-config).
const CLUES = [
  'Y and Z swapped: a German, Austrian or Swiss layout (QWERTZ).',
  'A and Q, and Z and W swapped, and the number row types é, è and à: a French layout (AZERTY).',
  'Shift + 2 types " and @ is Shift + \' instead: a UK layout.',
  "' and \" show nothing until the next key: a US International layout. The fix for that is under More fixes below.",
];

export const FIXES: readonly Fix[] = [
  {
    slug: 'wrong-characters',
    symbols: true,
    problem: 'Keyboard typing the wrong letters or symbols',
    name: 'Typing the wrong letters or symbols',
    cause: 'Almost always a second keyboard layout got switched on, usually by a shortcut pressed by accident. The keys are fine; the computer reads them as a different language.',
    os: {
      windows: {
        groups: [
          {
            title: 'Switch back',
            ways: [
              { what: 'Go to the next layout', keys: [['Win', 'Space']], note: 'Keep holding Win and press Space again until the right one is picked. The current layout shows next to the clock, for example ENG or DAN.' },
              { what: 'The other shortcuts that switch it by accident', keys: [['Alt', 'Shift']], note: 'Ctrl + Shift switches between layouts of the same language. Press the same keys again to switch back.' },
            ],
          },
          {
            title: 'Stop it happening again',
            ways: [
              { what: 'Remove the layouts you don\'t use', keys: [], note: 'Settings, Time & language, Language & region. Next to the language, open the ... menu and choose Language options. Under Keyboards, open the ... menu next to the layout and choose Remove.' },
              { what: 'Or turn off the Alt + Shift and Ctrl + Shift shortcuts', keys: [], note: 'Settings, Time & language, Typing, Advanced keyboard settings, Input language hot keys. Choose Change Key Sequence and set both to Not Assigned.' },
            ],
          },
        ],
        notes: CLUES,
      },
      macos: {
        groups: [
          {
            title: 'Switch back',
            ways: [
              { what: 'Go back to the input source you used before', keys: [['Control', 'Space']], note: 'Keep holding Control and press Space again to pick from the list.' },
              { what: 'Go to the next input source', keys: [['Control', 'Option', 'Space']] },
              { what: 'Or click the Input menu in the menu bar', keys: [], note: 'It sits on the right of the menu bar, as a flag or letters, whenever more than one input source is on.' },
            ],
          },
          {
            title: 'Stop it happening again',
            ways: [
              { what: 'Remove the input sources you don\'t use', keys: [], note: 'Apple menu, System Settings, Keyboard. Next to Input Sources click Edit, pick the one to remove and click the minus button.' },
              { what: 'Check what the Globe or fn key does', keys: [], note: 'In System Settings, Keyboard, "Press fn key to" or "Press Globe key to" can be set to Change Input Source. Set it to something else if you press it by accident.' },
            ],
          },
        ],
        notes: [...CLUES.slice(0, 2), 'Shift + 2 types " and @ is Shift + \' instead: British - PC. The plain British input source has @ on Shift + 2.', CLUES[3] ?? ''],
      },
      linux: {
        groups: [
          {
            title: 'GNOME (Ubuntu, Fedora)',
            ways: [
              { what: 'Go to the next input source', keys: [['Super', 'Space']], note: 'Shift + Super + Space goes back. The current one shows in the top bar.' },
              { what: 'Remove the ones you don\'t use', keys: [], note: 'Settings, Keyboard, Input Sources. Open the menu next to the layout and choose Remove.' },
            ],
          },
          {
            title: 'KDE Plasma',
            ways: [
              { what: 'Go to the next layout', keys: [['Meta', 'Alt', 'K']], note: 'Or click the layout name in the system tray.' },
              { what: 'Remove the ones you don\'t use', keys: [], note: 'System Settings, Keyboard, Layouts. Older installs may switch with Ctrl + Alt + K, or Alt + Shift if the installer set it up that way. The shortcuts are on the same page.' },
            ],
          },
        ],
        notes: [...CLUES, 'Tiling window managers such as Hyprland or Sway set layouts and the switch key in their own config file.'],
      },
    },
  },
  {
    slug: 'at-sign-and-quote-swapped',
    symbols: true,
    problem: '@ and " are swapped',
    name: '@ and " swapped',
    cause: 'The computer is set to a UK layout while the keyboard is printed for the US, or the other way round. On a US layout Shift + 2 types @; on a UK layout Shift + 2 types " and @ is Shift + the \' key.',
    os: {
      windows: {
        groups: [
          {
            ways: [
              { what: 'Switch to the layout printed on your keys', keys: [['Win', 'Space']], note: 'US keyboards want "US", UK keyboards want "United Kingdom". Keep holding Win and press Space again to pick.' },
              { what: 'Or type @ on the UK layout', keys: [['Shift', "'"]], note: 'The key with \' on it, on the right of the middle row. On the UK layout " is Shift + 2.' },
              { what: 'Remove the layout you don\'t want', keys: [], note: 'Settings, Time & language, Language & region, Language options, then Remove next to the keyboard under Keyboards.' },
            ],
          },
        ],
      },
      macos: {
        groups: [
          {
            ways: [
              { what: 'Switch to the input source that matches your keys', keys: [['Control', 'Space']], note: 'A Mac with a British keyboard normally wants "British", not "British - PC".' },
              { what: 'Remove the one you don\'t want', keys: [], note: 'System Settings, Keyboard, Input Sources, Edit. Pick it and click the minus button.' },
            ],
          },
        ],
        notes: ['Apple\'s own British layout keeps @ on Shift + 2. Only "British - PC" moves it to Shift + \', like a Windows UK keyboard.'],
      },
      linux: {
        groups: [
          { title: 'GNOME (Ubuntu, Fedora)', ways: [{ what: 'Switch to the matching input source', keys: [['Super', 'Space']], note: 'English (US) for US keys, English (UK) for UK keys. Change them in Settings, Keyboard, Input Sources.' }] },
          { title: 'KDE Plasma', ways: [{ what: 'Switch to the matching layout', keys: [['Meta', 'Alt', 'K']], note: 'Change them in System Settings, Keyboard, Layouts.' }] },
        ],
        notes: ['On English (UK), @ is Shift + \' or AltGr + Q.'],
      },
    },
  },
  {
    slug: 'quotes-need-space',
    symbols: true,
    problem: "' and \" only show up after the next key",
    name: "' and \" wait for the next key",
    cause: "The layout is an International one, where ' \" ` ~ and ^ are dead keys: they wait for the next letter so they can put an accent on it, like ' then e for é. That is on purpose, not a fault.",
    os: {
      windows: {
        groups: [
          {
            ways: [
              { what: 'Type the mark on its own', keys: [["'"], ['Space']], note: 'Press the key, then Space. The same goes for " ` ~ and ^.' },
              { what: 'Or switch to the plain US layout', keys: [['Win', 'Space']], note: 'United States-International is the one with dead keys. "US" has none.' },
            ],
          },
        ],
        notes: ['To drop United States-International for good: Settings, Time & language, Language & region, Language options, then Remove next to it under Keyboards. Add "US" first if it isn\'t there.'],
      },
      macos: {
        groups: [
          {
            ways: [
              { what: 'Type the mark on its own', keys: [["'"], ['Space']], note: 'Press the key, then Space.' },
              { what: 'Or switch to the plain U.S. or ABC input source', keys: [['Control', 'Space']], note: '"U.S. International - PC" is the one with dead quote keys.' },
            ],
          },
        ],
      },
      linux: {
        groups: [
          {
            ways: [
              { what: 'Type the mark on its own', keys: [["'"], ['Space']], note: 'Press the key, then Space.' },
              { what: 'Or type it straight away with AltGr', keys: [['AltGr', "'"]], note: 'AltGr + Shift + \' types ".' },
              { what: 'Or switch to the layout without dead keys', keys: [], note: 'English (US, intl., with dead keys) is the one that waits. Plain English (US), or English (intl., with AltGr dead keys), types \' right away. GNOME: Settings, Keyboard, Input Sources. KDE Plasma: System Settings, Keyboard, Layouts.' },
            ],
          },
        ],
      },
    },
  },
  {
    slug: 'fn-lock',
    problem: 'F1 to F12 change the volume or brightness instead',
    name: 'F keys change volume or brightness',
    cause: 'On most laptops and many keyboards the top row does two jobs, and a setting decides which one you get without holding Fn. It also works the other way: if the volume keys type F1 to F12, the same switch is the fix.',
    os: {
      windows: {
        groups: [
          {
            ways: [
              { what: 'Hold Fn for a real F key, once', keys: [['Fn', 'F5']], note: 'F5 is just an example. Any F key works the same.' },
              { what: 'Swap the top row for good on many Lenovo ThinkPad and Dell laptops', keys: [['Fn', 'Esc']], note: 'Look for a padlock or FnLk on the Esc key. Press again to swap back.' },
              { what: 'Or change it in the laptop\'s setup (BIOS)', keys: [], note: 'Lenovo IdeaPad and others: restart into the BIOS, then Configuration, Hotkey Mode. Some Lenovo models have it in Lenovo Vantage instead. Other brands call it Action Keys Mode or Function Key Behavior; the laptop maker\'s manual names it.' },
            ],
          },
        ],
        notes: ['This switch lives in the keyboard or the laptop, not in Windows, so it differs per brand.'],
      },
      macos: {
        groups: [
          {
            ways: [
              { what: 'Hold Fn (or Globe) for a real F key, once', keys: [['Fn', 'F5']], note: 'F5 is just an example.' },
              { what: 'Make the top row F1 to F12 by default', keys: [], note: 'Apple menu, System Settings, Keyboard, Keyboard Shortcuts, Function Keys. Turn on "Use F1, F2, etc. keys as standard function keys". Turn it off to get volume and brightness back.' },
            ],
          },
        ],
      },
      linux: {
        groups: [
          {
            ways: [
              { what: 'Hold Fn for a real F key, once', keys: [['Fn', 'F5']], note: 'F5 is just an example.' },
              { what: 'Swap the top row for good on many Lenovo ThinkPad and Dell laptops', keys: [['Fn', 'Esc']], note: 'Look for a padlock or FnLk on the Esc key.' },
              { what: 'Or change it in the laptop\'s setup (BIOS)', keys: [], note: 'Names differ per brand: Hotkey Mode on Lenovo IdeaPad, Action Keys Mode or Function Key Behavior on others.' },
            ],
          },
        ],
        notes: ['The Fn key is handled by the keyboard itself, so the fix is the same as on Windows.'],
      },
    },
  },
  {
    slug: 'number-pad',
    problem: 'Number pad not typing numbers',
    name: 'Number pad not typing numbers',
    cause: 'Num Lock is off, so the pad acts as arrows, Home and End instead. Less often an accessibility setting has turned the pad into a mouse.',
    os: {
      windows: {
        groups: [
          {
            ways: [
              { what: 'Turn Num Lock on', keys: [['Num Lock']], note: 'Most keyboards light up a small lamp when it is on. On laptops without the key it often shares a key with something else and needs Fn.' },
              { what: 'If the mouse pointer moves instead, turn off Mouse Keys', keys: [['Left Alt', 'Left Shift', 'Num Lock']] },
            ],
          },
        ],
      },
      macos: {
        groups: [
          {
            ways: [
              { what: 'Turn off Mouse Keys', keys: [], note: 'A Mac has no Num Lock, so a number pad always types numbers unless Mouse Keys uses it to move the pointer. Apple menu, System Settings, Accessibility, Pointer Control, then switch Mouse Keys off.' },
            ],
          },
        ],
        notes: ['Mouse Keys also uses 7, 8, 9, U, I, O, J, K, L and M on keyboards without a number pad. If those keys move the pointer, it is the same setting.'],
      },
      linux: {
        groups: [
          { ways: [{ what: 'Turn Num Lock on', keys: [['Num Lock']] }] },
          { title: 'GNOME (Ubuntu, Fedora)', ways: [{ what: 'If the pointer moves instead, turn off Mouse Keys', keys: [], note: 'Settings, Accessibility, Pointing & Clicking, Mouse Keys.' }] },
          { title: 'KDE Plasma', ways: [{ what: 'Make Num Lock start on', keys: [], note: 'System Settings, Keyboard, "NumLock on Plasma startup": pick Turn on.' }] },
        ],
      },
    },
  },
  {
    slug: 'typing-replaces-text',
    problem: 'Typing replaces the letters after the cursor',
    name: 'Typing deletes the next letter',
    cause: 'Overtype got switched on, usually by the Insert key: every letter you type replaces the one after the cursor instead of pushing it along.',
    os: {
      windows: {
        groups: [
          {
            ways: [
              { what: 'Press Insert once', keys: [['Insert']], note: 'Often labelled Ins. On laptops it may share a key with Delete or another key and need Fn.' },
              { what: 'In Microsoft Word', keys: [], note: 'File, Options, Advanced, Editing options. Turn off "Use overtype mode". Turn off "Use the Insert key to control overtype mode" so the key can\'t do it again.' },
            ],
          },
        ],
      },
      linux: {
        groups: [
          {
            ways: [
              { what: 'Press Insert once', keys: [['Insert']] },
              { what: 'In LibreOffice', keys: [], note: 'The status bar at the bottom says Overwrite while it is on. Click it, or press Insert, to go back.' },
            ],
          },
        ],
      },
    },
  },
  {
    slug: 'sticky-keys',
    problem: 'Shift, Ctrl or Alt stay held down (Sticky Keys)',
    name: 'Shift or Ctrl stays held down',
    cause: 'Sticky Keys is on. It lets you press Shift, Ctrl, Alt or Cmd one at a time instead of together, and on most computers pressing Shift five times in a row switches it on.',
    os: {
      windows: {
        groups: [
          {
            ways: [
              { what: 'Switch Sticky Keys off: press Shift five times in a row', keys: [['Shift']], note: 'The same five presses turn it on again.' },
              { what: 'Stop Shift from turning it on', keys: [['Win', 'U']], note: 'That opens Accessibility settings. Go to Keyboard, Sticky keys, and turn off the keyboard shortcut for Sticky keys.' },
            ],
          },
        ],
      },
      macos: {
        groups: [
          {
            ways: [
              { what: 'Switch Sticky Keys off', keys: [], note: 'Apple menu, System Settings, Accessibility, Keyboard. Turn Sticky Keys off.' },
              { what: 'Stop Shift from turning it on', keys: [], note: 'Click the info button next to Sticky Keys and turn off "Press the Shift key five times to toggle Sticky Keys".' },
            ],
          },
        ],
      },
      linux: {
        groups: [
          { title: 'GNOME (Ubuntu, Fedora)', ways: [{ what: 'Switch Sticky Keys off', keys: [], note: 'Settings, Accessibility, Typing, Sticky Keys. If "Enable by Keyboard" is on, pressing Shift five times also switches it, so turn that off too.' }] },
          { title: 'KDE Plasma', ways: [{ what: 'Switch Sticky Keys off', keys: [], note: 'System Settings, Accessibility, Modifier Keys, Use sticky keys. Under Activation Shortcuts, pressing Shift five times turns it on.' }] },
        ],
      },
    },
  },
  {
    slug: 'keys-slow-or-ignored',
    problem: 'Keys only work when held down, or are ignored',
    name: 'Keys ignored unless held',
    cause: 'Filter Keys (Windows) or Slow Keys (Mac and Linux) is on: a key only counts if it is held for a moment. On Windows and Linux, holding Shift for eight seconds switches it on.',
    os: {
      windows: {
        groups: [
          {
            ways: [
              { what: 'Switch Filter Keys off: hold the right Shift key for eight seconds', keys: [['Right Shift']] },
              { what: 'Or in settings', keys: [['Win', 'U']], note: 'That opens Accessibility settings. Go to Keyboard and turn off Filter keys, and its keyboard shortcut.' },
            ],
          },
        ],
      },
      macos: {
        groups: [{ ways: [{ what: 'Switch Slow Keys off', keys: [], note: 'Apple menu, System Settings, Accessibility, Keyboard. Turn Slow Keys off.' }] }],
      },
      linux: {
        groups: [
          { title: 'GNOME (Ubuntu, Fedora)', ways: [{ what: 'Switch Slow Keys off', keys: [], note: 'Settings, Accessibility, Typing, Slow Keys. With "Enable by Keyboard" on, holding Shift for eight seconds switches it too. Bounce Keys, just below, ignores quick repeated presses.' }] },
          { title: 'KDE Plasma', ways: [{ what: 'Switch Slow Keys off', keys: [], note: 'System Settings, Accessibility, Keyboard Filters. Bounce keys is there too. Holding Shift for eight seconds turns Slow keys on.' }] },
        ],
      },
    },
  },
];
