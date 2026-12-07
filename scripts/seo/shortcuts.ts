// Everyday computer shortcuts, per computer. Only the defaults that ship with each
// system: anything that depends on an app, a setting or a distribution says so in
// a note instead of pretending to be universal. Checked against Microsoft, Apple,
// GNOME and KDE documentation in December 2026.
import type { OS } from '../../src/domain/types';

/** One way to do it. `keys` is a sequence of combos: [['Cmd', 'Shift', '4'], ['Space']] is "Cmd + Shift + 4, then Space". */
export interface Way {
  what: string;
  keys: string[][];
  note?: string;
}

/** Linux has no single answer, so its ways come per desktop. */
export interface Group {
  title?: string;
  ways: Way[];
}

export interface Shortcut {
  slug: string;
  /** Reads after "How to": "take a screenshot". */
  task: string;
  /** Short name for lists and tables. */
  name: string;
  os: Record<OS, { groups: Group[]; notes?: string[] }>;
}

const TILING = 'Tiling window managers such as Hyprland, Sway or i3, and setups built on them like Omarchy, set every shortcut in their own config file. Look there, or in the setup\'s cheat sheet.';

export const SHORTCUTS: readonly Shortcut[] = [
  {
    slug: 'screenshot',
    task: 'take a screenshot',
    name: 'Screenshot',
    os: {
      windows: {
        groups: [
          {
            ways: [
              { what: 'Part of the screen, copied so you can paste it', keys: [['Win', 'Shift', 'S']], note: 'Drag over the part you want. It also shows up in the Snipping Tool to save.' },
              { what: 'The whole screen, saved as a file', keys: [['Win', 'PrtScn']], note: 'It lands in Pictures, in the Screenshots folder.' },
              { what: 'Only the active window, copied', keys: [['Alt', 'PrtScn']] },
              { what: 'Print Screen on its own', keys: [['PrtScn']], note: 'Opens the Snipping Tool or copies the whole screen, depending on "Use the Print screen key to open screen capture" under Settings, Accessibility, Keyboard.' },
            ],
          },
        ],
        notes: ['Laptops without a PrtScn key often have it on the Fn layer, for example Fn + Insert.'],
      },
      macos: {
        groups: [
          {
            ways: [
              { what: 'The whole screen', keys: [['Shift', 'Cmd', '3']] },
              { what: 'Part of the screen', keys: [['Shift', 'Cmd', '4']], note: 'Drag over the part you want.' },
              { what: 'One window', keys: [['Shift', 'Cmd', '4'], ['Space']], note: 'Then click the window.' },
              { what: 'All the options, including recording', keys: [['Shift', 'Cmd', '5']] },
            ],
          },
        ],
        notes: ['Screenshots are saved on the desktop. Add Control to any of these to copy the picture instead, ready to paste.'],
      },
      linux: {
        groups: [
          {
            title: 'GNOME (Ubuntu, Fedora)',
            ways: [
              { what: 'Open the screenshot tool, then pick an area, the screen or a window', keys: [['PrtScn']] },
              { what: 'The whole screen, straight away', keys: [['Shift', 'PrtScn']] },
              { what: 'The active window, straight away', keys: [['Alt', 'PrtScn']] },
            ],
          },
          {
            title: 'KDE Plasma',
            ways: [
              { what: 'Open Spectacle, the screenshot tool', keys: [['PrtScn']] },
              { what: 'Part of the screen', keys: [['Meta', 'Shift', 'PrtScn']] },
              { what: 'The active window', keys: [['Meta', 'PrtScn']] },
              { what: 'The whole screen', keys: [['Shift', 'PrtScn']] },
            ],
          },
        ],
        notes: ['GNOME saves to Pictures, in the Screenshots folder, and copies the picture too.', TILING],
      },
    },
  },
  {
    slug: 'record-screen',
    task: 'record your screen',
    name: 'Record the screen',
    os: {
      windows: {
        groups: [
          {
            ways: [
              { what: 'Record with the Snipping Tool', keys: [['Win', 'Shift', 'R']], note: 'Pick the area, then press Start. Needs a recent Windows 11.' },
              { what: 'Record the game or app in front (Xbox Game Bar)', keys: [['Win', 'Alt', 'R']] },
            ],
          },
        ],
      },
      macos: { groups: [{ ways: [{ what: 'Open the screenshot and recording toolbar', keys: [['Shift', 'Cmd', '5']], note: 'Choose "Record entire screen" or "Record selected portion", then Record.' }] }], notes: ['To stop, click the stop button in the menu bar.'] },
      linux: {
        groups: [
          { title: 'GNOME (Ubuntu, Fedora)', ways: [{ what: 'Start recording the screen', keys: [['Shift', 'Ctrl', 'Alt', 'R']], note: 'Stop it with the red button in the top bar. Recordings go to Videos, in Screencasts.' }, { what: 'Or open the screenshot tool and switch it to video', keys: [['PrtScn'], ['V']] }] },
          { title: 'KDE Plasma', ways: [{ what: 'Open Spectacle and pick a recording mode', keys: [['PrtScn']] }] },
        ],
        notes: [TILING],
      },
    },
  },
  {
    slug: 'copy-paste',
    task: 'copy and paste',
    name: 'Copy, cut and paste',
    os: {
      windows: {
        groups: [
          {
            ways: [
              { what: 'Copy', keys: [['Ctrl', 'C']] },
              { what: 'Cut', keys: [['Ctrl', 'X']] },
              { what: 'Paste', keys: [['Ctrl', 'V']] },
              { what: 'Select everything first', keys: [['Ctrl', 'A']] },
              { what: 'Paste from the clipboard history', keys: [['Win', 'V']], note: 'Turn it on the first time it asks.' },
              { what: 'Paste as plain text', keys: [['Ctrl', 'Shift', 'V']], note: 'In most browsers and many apps.' },
            ],
          },
        ],
      },
      macos: {
        groups: [
          {
            ways: [
              { what: 'Copy', keys: [['Cmd', 'C']] },
              { what: 'Cut', keys: [['Cmd', 'X']] },
              { what: 'Paste', keys: [['Cmd', 'V']] },
              { what: 'Select everything first', keys: [['Cmd', 'A']] },
              { what: 'Paste as plain text (paste and match style)', keys: [['Option', 'Shift', 'Cmd', 'V']] },
              { what: 'Move a file in Finder: copy it, then paste with', keys: [['Option', 'Cmd', 'V']] },
            ],
          },
        ],
        notes: ['The Mac has no Cut for files. Copy them, then move them with Option + Cmd + V.'],
      },
      linux: {
        groups: [
          {
            ways: [
              { what: 'Copy', keys: [['Ctrl', 'C']] },
              { what: 'Cut', keys: [['Ctrl', 'X']] },
              { what: 'Paste', keys: [['Ctrl', 'V']] },
              { what: 'Select everything first', keys: [['Ctrl', 'A']] },
              { what: 'Copy and paste in a terminal', keys: [['Ctrl', 'Shift', 'C']], note: 'Paste with Ctrl + Shift + V. Plain Ctrl + C stops the running program instead.' },
            ],
          },
        ],
        notes: ['Selecting text with the mouse also copies it, and a middle click pastes it. That is a separate clipboard from Ctrl + C.'],
      },
    },
  },
  {
    slug: 'undo-redo',
    task: 'undo and redo',
    name: 'Undo and redo',
    os: {
      windows: { groups: [{ ways: [{ what: 'Undo', keys: [['Ctrl', 'Z']] }, { what: 'Redo', keys: [['Ctrl', 'Y']], note: 'Some apps use Ctrl + Shift + Z instead.' }] }] },
      macos: { groups: [{ ways: [{ what: 'Undo', keys: [['Cmd', 'Z']] }, { what: 'Redo', keys: [['Shift', 'Cmd', 'Z']] }] }] },
      linux: { groups: [{ ways: [{ what: 'Undo', keys: [['Ctrl', 'Z']] }, { what: 'Redo', keys: [['Ctrl', 'Shift', 'Z']], note: 'Some apps use Ctrl + Y instead.' }] }] },
    },
  },
  {
    slug: 'switch-windows',
    task: 'switch between windows',
    name: 'Switch windows',
    os: {
      windows: {
        groups: [
          {
            ways: [
              { what: 'Switch to another window', keys: [['Alt', 'Tab']], note: 'Keep holding Alt and press Tab again to go further.' },
              { what: 'See all windows and desktops', keys: [['Win', 'Tab']] },
            ],
          },
        ],
      },
      macos: {
        groups: [
          {
            ways: [
              { what: 'Switch to another app', keys: [['Cmd', 'Tab']] },
              { what: 'Switch between windows of the same app', keys: [['Cmd', '`']], note: 'The key above Tab, or left of Z on some keyboards.' },
              { what: 'See all windows (Mission Control)', keys: [['Control', '↑']] },
            ],
          },
        ],
      },
      linux: {
        groups: [
          { title: 'GNOME (Ubuntu, Fedora)', ways: [{ what: 'Switch to another app', keys: [['Super', 'Tab']], note: 'Alt + Tab does the same by default.' }, { what: 'Switch between windows of the same app', keys: [['Super', '`']] }, { what: 'See all windows', keys: [['Super']] }] },
          { title: 'KDE Plasma', ways: [{ what: 'Switch to another window', keys: [['Alt', 'Tab']] }, { what: 'See all windows', keys: [['Meta', 'W']] }] },
        ],
        notes: [TILING],
      },
    },
  },
  {
    slug: 'close-window',
    task: 'close a window or app',
    name: 'Close a window',
    os: {
      windows: { groups: [{ ways: [{ what: 'Close the window in front', keys: [['Alt', 'F4']], note: 'With no window in front it opens the shut down dialog.' }, { what: 'Close a tab or document', keys: [['Ctrl', 'W']] }] }] },
      macos: { groups: [{ ways: [{ what: 'Close the window', keys: [['Cmd', 'W']], note: 'The app keeps running.' }, { what: 'Quit the app', keys: [['Cmd', 'Q']] }] }] },
      linux: { groups: [{ ways: [{ what: 'Close the window in front', keys: [['Alt', 'F4']], note: 'GNOME and KDE Plasma.' }, { what: 'Close a tab or document', keys: [['Ctrl', 'W']] }] }], notes: [TILING] },
    },
  },
  {
    slug: 'force-quit',
    task: 'force quit a frozen app',
    name: 'Force quit',
    os: {
      windows: { groups: [{ ways: [{ what: 'Open Task Manager', keys: [['Ctrl', 'Shift', 'Esc']], note: 'Pick the app and click End task.' }, { what: 'Or the security screen, which works even when everything hangs', keys: [['Ctrl', 'Alt', 'Delete']] }] }] },
      macos: { groups: [{ ways: [{ what: 'Open Force Quit', keys: [['Option', 'Cmd', 'Esc']], note: 'Pick the app and click Force Quit.' }] }] },
      linux: {
        groups: [
          { title: 'KDE Plasma', ways: [{ what: 'Show running programs', keys: [['Meta', 'Esc']], note: 'Older Plasma versions use Ctrl + Esc.' }] },
          { title: 'GNOME (Ubuntu, Fedora)', ways: [{ what: 'Close the frozen window', keys: [['Alt', 'F4']], note: 'GNOME offers Force Quit when an app stops answering. For more, open the System Monitor app.' }] },
        ],
      },
    },
  },
  {
    slug: 'lock-screen',
    task: 'lock your screen',
    name: 'Lock the screen',
    os: {
      windows: { groups: [{ ways: [{ what: 'Lock', keys: [['Win', 'L']] }] }] },
      macos: { groups: [{ ways: [{ what: 'Lock', keys: [['Control', 'Cmd', 'Q']] }] }] },
      linux: { groups: [{ title: 'GNOME and KDE Plasma', ways: [{ what: 'Lock', keys: [['Super', 'L']] }] }], notes: [TILING] },
    },
  },
  {
    slug: 'show-desktop',
    task: 'show the desktop',
    name: 'Show the desktop',
    os: {
      windows: { groups: [{ ways: [{ what: 'Show the desktop, press again to bring the windows back', keys: [['Win', 'D']] }] }] },
      macos: { groups: [{ ways: [{ what: 'Show the desktop', keys: [['Cmd', 'F3']], note: 'F3 is the Mission Control key. On older keyboards press F11 instead.' }] }] },
      linux: {
        groups: [
          { title: 'KDE Plasma', ways: [{ what: 'Peek at the desktop', keys: [['Meta', 'D']] }] },
          { title: 'GNOME (Ubuntu, Fedora)', ways: [{ what: 'Show all windows and the search instead', keys: [['Super']], note: 'GNOME has no show desktop shortcut by default. Set one under Settings, Keyboard, Keyboard Shortcuts, Navigation, "Hide all normal windows".' }] },
        ],
      },
    },
  },
  {
    slug: 'snap-windows',
    task: 'snap a window to half the screen',
    name: 'Snap windows side by side',
    os: {
      windows: { groups: [{ ways: [{ what: 'Snap to the left or right half', keys: [['Win', '←']], note: 'Or Win + →. Win + ↑ maximises.' }, { what: 'Pick a layout', keys: [['Win', 'Z']] }] }] },
      macos: { groups: [{ ways: [{ what: 'Tile to the left or right half', keys: [['Fn', 'Control', '←']], note: 'Or the right arrow. Needs macOS 15 Sequoia or later. Fn + Control + F fills the screen.' }] }] },
      linux: {
        groups: [{ title: 'GNOME and KDE Plasma', ways: [{ what: 'Snap to the left or right half', keys: [['Super', '←']], note: 'Or Super + →. Super + ↑ maximises.' }] }],
        notes: ['Tiling window managers such as Hyprland or i3 place every window side by side on their own.'],
      },
    },
  },
  {
    slug: 'emoji-panel',
    task: 'open the emoji and symbol picker',
    name: 'Emoji and symbols',
    os: {
      windows: { groups: [{ ways: [{ what: 'Open the emoji and symbol panel', keys: [['Win', '.']], note: 'Symbols like ©, ½ and → are under the Ω tab.' }] }] },
      macos: { groups: [{ ways: [{ what: 'Open the Character Viewer', keys: [['Control', 'Cmd', 'Space']], note: 'Or press the Globe (fn) key on newer keyboards.' }] }] },
      linux: {
        groups: [
          { title: 'GNOME (Ubuntu, Fedora)', ways: [{ what: 'Emoji picker in a text box', keys: [['Ctrl', '.']], note: 'Works in GNOME (GTK) apps.' }] },
          { title: 'KDE Plasma', ways: [{ what: 'Open the Emoji Selector', keys: [['Meta', '.']] }] },
        ],
      },
    },
  },
  {
    slug: 'search-apps',
    task: 'open an app by typing its name',
    name: 'Search for apps',
    os: {
      windows: { groups: [{ ways: [{ what: 'Open Start and type', keys: [['Win']] }, { what: 'Open search', keys: [['Win', 'S']] }] }] },
      macos: { groups: [{ ways: [{ what: 'Open Spotlight and type', keys: [['Cmd', 'Space']] }] }] },
      linux: {
        groups: [
          { title: 'GNOME (Ubuntu, Fedora)', ways: [{ what: 'Open the overview and type', keys: [['Super']] }] },
          { title: 'KDE Plasma', ways: [{ what: 'Open the launcher and type', keys: [['Meta']] }, { what: 'Or KRunner', keys: [['Alt', 'Space']] }] },
        ],
        notes: [TILING],
      },
    },
  },
  {
    slug: 'find-on-page',
    task: 'search for text on a page',
    name: 'Find on page',
    os: {
      windows: { groups: [{ ways: [{ what: 'Find', keys: [['Ctrl', 'F']] }, { what: 'Next match', keys: [['Enter']], note: 'F3 also works in most browsers.' }] }] },
      macos: { groups: [{ ways: [{ what: 'Find', keys: [['Cmd', 'F']] }, { what: 'Next match', keys: [['Cmd', 'G']] }] }] },
      linux: { groups: [{ ways: [{ what: 'Find', keys: [['Ctrl', 'F']] }, { what: 'Next match', keys: [['Enter']], note: 'Ctrl + G also works in most browsers.' }] }] },
    },
  },
  {
    slug: 'reopen-closed-tab',
    task: 'reopen a closed browser tab',
    name: 'Reopen a closed tab',
    os: {
      windows: { groups: [{ ways: [{ what: 'Reopen the last closed tab', keys: [['Ctrl', 'Shift', 'T']], note: 'Press again for the one before. New tab is Ctrl + T.' }] }] },
      macos: { groups: [{ ways: [{ what: 'Reopen the last closed tab', keys: [['Shift', 'Cmd', 'T']], note: 'Press again for the one before. New tab is Cmd + T.' }] }] },
      linux: { groups: [{ ways: [{ what: 'Reopen the last closed tab', keys: [['Ctrl', 'Shift', 'T']], note: 'Press again for the one before. New tab is Ctrl + T.' }] }] },
    },
  },
];
