import { useStore, type SidebarView } from '../store';
import { THEMES } from '../themes/presets';
import { activeEditor, runEditorAction } from '../monaco/editorRegistry';
import { supportsFsAccess } from '../fs/fsAccessProvider';
import { basename } from '../lib/path';
import { terminalBridge } from '../terminal/bridge';

export interface Command {
  id: string;
  title: string;
  category: string;
  /** e.g. "mod+shift+p". "mod" = Cmd on macOS, Ctrl elsewhere. */
  keybinding?: string;
  /** Display-only binding handled elsewhere (e.g. inside Monaco). */
  hint?: string;
  run: () => void | Promise<void>;
}

const s = () => useStore.getState();

function openView(view: SidebarView) {
  useStore.setState({ activeView: view, sidebarVisible: true });
}

async function saveActive() {
  const tab = s().activeTab();
  if (!tab) return;
  if (s().flair.formatOnSave) await runEditorAction('editor.action.formatDocument');
  const ok = await s().saveFile(tab.path);
  if (ok) s().toast('success', `Saved ${basename(tab.path)}`);
}

export function getCommands(): Command[] {
  const cmds: Command[] = [
    // Command palette & navigation
    { id: 'workbench.showCommands', category: 'View', title: 'Show All Commands', keybinding: 'mod+shift+p', run: () => s().openPalette('commands') },
    { id: 'workbench.quickOpen', category: 'Go', title: 'Go to File…', keybinding: 'mod+p', run: () => s().openPalette('files') },
    { id: 'workbench.showExplorer', category: 'View', title: 'Show Explorer', keybinding: 'mod+shift+e', run: () => openView('explorer') },
    { id: 'workbench.showSearch', category: 'View', title: 'Search in Files', keybinding: 'mod+shift+f', run: () => openView('search') },
    { id: 'workbench.showScm', category: 'View', title: 'Show Source Control', keybinding: 'mod+shift+g', run: () => openView('scm') },
    { id: 'workbench.showExtensions', category: 'View', title: 'Show Extensions', keybinding: 'mod+shift+x', run: () => openView('extensions') },
    { id: 'workbench.showFlair', category: 'Preferences', title: 'Open Theme & Flair Customizer', run: () => openView('flair') },
    { id: 'workbench.toggleSidebar', category: 'View', title: 'Toggle Primary Sidebar', keybinding: 'mod+b', run: () => s().toggleSidebar() },
    { id: 'workbench.togglePanel', category: 'View', title: 'Toggle Bottom Panel', keybinding: 'mod+j', run: () => s().togglePanel() },
    { id: 'workbench.toggleTerminal', category: 'Terminal', title: 'Toggle Terminal', keybinding: 'mod+`', run: () => s().togglePanel('terminal') },
    { id: 'workbench.showProblems', category: 'View', title: 'Show Problems', keybinding: 'mod+shift+m', run: () => s().showPanel('problems') },
    { id: 'workbench.showOutput', category: 'View', title: 'Show Output', keybinding: 'mod+shift+u', run: () => s().showPanel('output') },

    // Files
    { id: 'file.save', category: 'File', title: 'Save', keybinding: 'mod+s', run: saveActive },
    { id: 'file.saveAll', category: 'File', title: 'Save All', keybinding: 'mod+alt+s', run: () => s().saveAll() },
    { id: 'file.newFile', category: 'File', title: 'New File…', keybinding: 'alt+n', run: () => s().startCreate('file') },
    { id: 'file.newFolder', category: 'File', title: 'New Folder…', run: () => s().startCreate('dir') },
    {
      id: 'file.openFolder',
      category: 'File',
      title: supportsFsAccess() ? 'Open Folder…' : 'Open Folder… (needs Chrome or Edge)',
      keybinding: 'mod+o',
      run: () => s().openLocalFolder(),
    },
    { id: 'file.resetSample', category: 'File', title: 'Open Sample Workspace (reset)', run: () => s().resetSampleWorkspace() },
    {
      id: 'file.revert',
      category: 'File',
      title: 'Revert File',
      run: () => {
        const tab = s().activeTab();
        if (tab) s().revertFile(tab.path);
      },
    },
    {
      id: 'file.compareWithBaseline',
      category: 'File',
      title: 'Compare with Last Commit (Diff View)',
      run: () => {
        const tab = s().activeTab();
        if (tab) s().openFile(tab.path, { kind: 'diff' });
      },
    },

    // Editor
    { id: 'editor.splitRight', category: 'View', title: 'Split Editor Right', keybinding: 'mod+\\', run: () => s().splitEditor('horizontal') },
    { id: 'editor.splitDown', category: 'View', title: 'Split Editor Down', keybinding: 'mod+alt+\\', run: () => s().splitEditor('vertical') },
    { id: 'editor.close', category: 'View', title: 'Close Editor', keybinding: 'alt+w', run: () => s().closeActiveTab() },
    { id: 'editor.closeAll', category: 'View', title: 'Close All Editors', run: () => s().closeAllTabs() },
    { id: 'editor.closeGroup', category: 'View', title: 'Close Editor Group', run: () => s().closeGroup(s().activeGroupId) },
    { id: 'editor.nextTab', category: 'View', title: 'Open Next Editor', keybinding: 'alt+]', run: () => s().cycleTab(1) },
    { id: 'editor.prevTab', category: 'View', title: 'Open Previous Editor', keybinding: 'alt+[', run: () => s().cycleTab(-1) },
    { id: 'editor.format', category: 'Editor', title: 'Format Document', hint: 'shift+alt+f', run: () => void runEditorAction('editor.action.formatDocument') },
    { id: 'editor.gotoLine', category: 'Go', title: 'Go to Line…', hint: 'ctrl+g', run: () => void runEditorAction('editor.action.gotoLine') },
    { id: 'editor.find', category: 'Editor', title: 'Find', hint: 'mod+f', run: () => void runEditorAction('actions.find') },
    { id: 'editor.replace', category: 'Editor', title: 'Replace', hint: 'mod+h', run: () => void runEditorAction('editor.action.startFindReplaceAction') },
    { id: 'editor.rename', category: 'Editor', title: 'Rename Symbol', hint: 'F2', run: () => void runEditorAction('editor.action.rename') },
    { id: 'editor.gotoDefinition', category: 'Go', title: 'Go to Definition', hint: 'F12', run: () => void runEditorAction('editor.action.revealDefinition') },
    { id: 'editor.foldAll', category: 'Editor', title: 'Fold All', run: () => void runEditorAction('editor.foldAll') },
    { id: 'editor.unfoldAll', category: 'Editor', title: 'Unfold All', run: () => void runEditorAction('editor.unfoldAll') },
    { id: 'editor.toggleMinimap', category: 'View', title: 'Toggle Minimap', run: () => s().setFlair({ minimap: !s().flair.minimap }) },
    { id: 'editor.toggleWordWrap', category: 'View', title: 'Toggle Word Wrap', keybinding: 'alt+z', run: () => s().setFlair({ wordWrap: !s().flair.wordWrap }) },
    { id: 'editor.toggleStickyScroll', category: 'View', title: 'Toggle Sticky Scroll', run: () => s().setFlair({ stickyScroll: !s().flair.stickyScroll }) },
    { id: 'editor.toggleBrackets', category: 'View', title: 'Toggle Bracket Pair Colorization', run: () => s().setFlair({ bracketColors: !s().flair.bracketColors }) },
    { id: 'editor.toggleFormatOnSave', category: 'Preferences', title: 'Toggle Format on Save', run: () => s().setFlair({ formatOnSave: !s().flair.formatOnSave }) },
    { id: 'editor.fontBigger', category: 'View', title: 'Increase Editor Font Size', keybinding: 'mod+=', run: () => s().setFlair({ fontSize: Math.min(28, s().flair.fontSize + 1) }) },
    { id: 'editor.fontSmaller', category: 'View', title: 'Decrease Editor Font Size', keybinding: 'mod+-', run: () => s().setFlair({ fontSize: Math.max(9, s().flair.fontSize - 1) }) },
    {
      id: 'editor.focus',
      category: 'View',
      title: 'Focus Active Editor',
      run: () => activeEditor()?.focus(),
    },

    // Flair
    { id: 'flair.toggleGlass', category: 'Flair', title: 'Toggle Glass Panels', run: () => s().setFlair({ glass: !s().flair.glass }) },
    { id: 'flair.toggleGlow', category: 'Flair', title: 'Toggle Ambient Glow', run: () => s().setFlair({ glow: !s().flair.glow }) },
    { id: 'flair.toggleTrail', category: 'Flair', title: 'Toggle Cursor Trail', run: () => s().setFlair({ caretTrail: !s().flair.caretTrail }) },
    { id: 'flair.toggleLigatures', category: 'Flair', title: 'Toggle Font Ligatures', run: () => s().setFlair({ ligatures: !s().flair.ligatures }) },
    { id: 'flair.toggleAnimations', category: 'Flair', title: 'Toggle UI Animations', run: () => s().setFlair({ animSpeed: s().flair.animSpeed > 0 ? 0 : 1 }) },
    { id: 'flair.reset', category: 'Flair', title: 'Reset Theme & Flair to Defaults', run: () => s().resetFlair() },

    // Terminal
    { id: 'terminal.clear', category: 'Terminal', title: 'Clear Terminal', run: () => terminalBridge.clear() },
    { id: 'terminal.reconnect', category: 'Terminal', title: 'Reconnect to Local Shell', run: () => terminalBridge.reconnect() },
    { id: 'output.clear', category: 'Output', title: 'Clear Output', run: () => s().clearOutput() },
  ];

  for (const t of THEMES) {
    cmds.push({
      id: `theme.${t.id}`,
      category: 'Preferences',
      title: `Color Theme: ${t.name}`,
      run: () => {
        s().applyThemePreset(t.id);
        s().toast('info', `Theme: ${t.name}`);
      },
    });
  }
  return cmds;
}
