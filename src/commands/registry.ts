import { useStore, type SidebarView } from '../store';
import { setThemePref, toggleThemeMode } from '../themes/mode';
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
  return [
    // Command palette and navigation
    { id: 'workbench.showCommands', category: 'View', title: 'Show all commands', keybinding: 'mod+shift+p', run: () => s().openPalette('commands') },
    { id: 'workbench.quickOpen', category: 'Go', title: 'Go to file…', keybinding: 'mod+p', run: () => s().openPalette('files') },
    { id: 'workbench.showExplorer', category: 'View', title: 'Show explorer', keybinding: 'mod+shift+e', run: () => openView('explorer') },
    { id: 'workbench.showSearch', category: 'View', title: 'Search in files', keybinding: 'mod+shift+f', run: () => openView('search') },
    { id: 'workbench.showScm', category: 'View', title: 'Show source control', keybinding: 'mod+shift+g', run: () => openView('scm') },
    { id: 'workbench.showClaude', category: 'View', title: 'Open Claude coding agent', keybinding: 'mod+shift+a', run: () => openView('claude') },
    { id: 'workbench.showExtensions', category: 'View', title: 'Show extensions', keybinding: 'mod+shift+x', run: () => openView('extensions') },
    { id: 'workbench.showAppearance', category: 'Preferences', title: 'Open appearance settings', keybinding: 'mod+,', run: () => openView('appearance') },
    { id: 'workbench.toggleSidebar', category: 'View', title: 'Toggle sidebar', keybinding: 'mod+b', run: () => s().toggleSidebar() },
    { id: 'workbench.togglePanel', category: 'View', title: 'Toggle bottom panel', keybinding: 'mod+j', run: () => s().togglePanel() },
    { id: 'workbench.toggleTerminal', category: 'Terminal', title: 'Toggle terminal', keybinding: 'mod+`', run: () => s().togglePanel('terminal') },
    { id: 'workbench.showProblems', category: 'View', title: 'Show problems', keybinding: 'mod+shift+m', run: () => s().showPanel('problems') },
    { id: 'workbench.showOutput', category: 'View', title: 'Show output', keybinding: 'mod+shift+u', run: () => s().showPanel('output') },

    // Theme
    { id: 'theme.toggle', category: 'Preferences', title: 'Switch between light and dark mode', run: toggleThemeMode },
    { id: 'theme.light', category: 'Preferences', title: 'Use light mode', run: () => setThemePref('light') },
    { id: 'theme.dark', category: 'Preferences', title: 'Use dark mode', run: () => setThemePref('dark') },
    { id: 'theme.system', category: 'Preferences', title: 'Follow the system light or dark setting', run: () => setThemePref('system') },

    // Git
    { id: 'git.clone', category: 'Git', title: 'Clone a repository…', run: () => s().setGitDialog('clone') },
    { id: 'git.workspaces', category: 'Git', title: 'Switch workspace…', run: () => s().setGitDialog('workspaces') },
    { id: 'git.commit', category: 'Git', title: 'Commit…', run: () => openView('scm') },
    { id: 'git.pull', category: 'Git', title: 'Pull', run: () => (s().workspace?.kind === 'git' ? s().gitPull() : s().toast('info', 'Pull works in cloned repositories', 'Clone one first.')) },
    { id: 'git.push', category: 'Git', title: 'Push', run: () => (s().workspace?.kind === 'git' ? s().gitPush() : s().toast('info', 'Push works in cloned repositories', 'Clone one first.')) },

    // Files
    { id: 'file.save', category: 'File', title: 'Save', keybinding: 'mod+s', run: saveActive },
    { id: 'file.saveAll', category: 'File', title: 'Save all', keybinding: 'mod+alt+s', run: () => s().saveAll() },
    { id: 'file.newFile', category: 'File', title: 'New file…', keybinding: 'alt+n', run: () => s().startCreate('file') },
    { id: 'file.newFolder', category: 'File', title: 'New folder…', run: () => s().startCreate('dir') },
    {
      id: 'file.openFolder',
      category: 'File',
      title: supportsFsAccess() ? 'Open folder…' : 'Open folder… (needs Chrome or Edge)',
      keybinding: 'mod+o',
      run: () => s().openLocalFolder(),
    },
    { id: 'file.resetSample', category: 'File', title: 'Open the sample workspace (reset)', run: () => s().resetSampleWorkspace() },
    {
      id: 'file.revert',
      category: 'File',
      title: 'Revert file',
      run: () => {
        const tab = s().activeTab();
        if (tab) s().revertFile(tab.path);
      },
    },
    {
      id: 'file.compareWithBaseline',
      category: 'File',
      title: 'Compare with last commit (diff view)',
      run: () => {
        const tab = s().activeTab();
        if (tab) s().openFile(tab.path, { kind: 'diff' });
      },
    },

    // Editor
    { id: 'editor.splitRight', category: 'View', title: 'Split editor right', keybinding: 'mod+\\', run: () => s().splitEditor('horizontal') },
    { id: 'editor.splitDown', category: 'View', title: 'Split editor down', keybinding: 'mod+alt+\\', run: () => s().splitEditor('vertical') },
    { id: 'editor.close', category: 'View', title: 'Close editor', keybinding: 'alt+w', run: () => s().closeActiveTab() },
    { id: 'editor.closeAll', category: 'View', title: 'Close all editors', run: () => s().closeAllTabs() },
    { id: 'editor.closeGroup', category: 'View', title: 'Close editor group', run: () => s().closeGroup(s().activeGroupId) },
    { id: 'editor.nextTab', category: 'View', title: 'Open next editor', keybinding: 'alt+]', run: () => s().cycleTab(1) },
    { id: 'editor.prevTab', category: 'View', title: 'Open previous editor', keybinding: 'alt+[', run: () => s().cycleTab(-1) },
    { id: 'editor.format', category: 'Editor', title: 'Format document', hint: 'shift+alt+f', run: () => void runEditorAction('editor.action.formatDocument') },
    { id: 'editor.gotoLine', category: 'Go', title: 'Go to line…', hint: 'ctrl+g', run: () => void runEditorAction('editor.action.gotoLine') },
    { id: 'editor.find', category: 'Editor', title: 'Find', hint: 'mod+f', run: () => void runEditorAction('actions.find') },
    { id: 'editor.replace', category: 'Editor', title: 'Replace', hint: 'mod+h', run: () => void runEditorAction('editor.action.startFindReplaceAction') },
    { id: 'editor.rename', category: 'Editor', title: 'Rename symbol', hint: 'F2', run: () => void runEditorAction('editor.action.rename') },
    { id: 'editor.gotoDefinition', category: 'Go', title: 'Go to definition', hint: 'F12', run: () => void runEditorAction('editor.action.revealDefinition') },
    { id: 'editor.foldAll', category: 'Editor', title: 'Fold all', run: () => void runEditorAction('editor.foldAll') },
    { id: 'editor.unfoldAll', category: 'Editor', title: 'Unfold all', run: () => void runEditorAction('editor.unfoldAll') },
    { id: 'editor.toggleMinimap', category: 'View', title: 'Toggle minimap', run: () => s().setFlair({ minimap: !s().flair.minimap }) },
    { id: 'editor.toggleWordWrap', category: 'View', title: 'Toggle word wrap', keybinding: 'alt+z', run: () => s().setFlair({ wordWrap: !s().flair.wordWrap }) },
    { id: 'editor.toggleStickyScroll', category: 'View', title: 'Toggle sticky scroll', run: () => s().setFlair({ stickyScroll: !s().flair.stickyScroll }) },
    { id: 'editor.toggleBrackets', category: 'View', title: 'Toggle bracket pair colours', run: () => s().setFlair({ bracketColors: !s().flair.bracketColors }) },
    { id: 'editor.toggleFormatOnSave', category: 'Preferences', title: 'Toggle format on save', run: () => s().setFlair({ formatOnSave: !s().flair.formatOnSave }) },
    { id: 'editor.toggleLigatures', category: 'Preferences', title: 'Toggle font ligatures', run: () => s().setFlair({ ligatures: !s().flair.ligatures }) },
    { id: 'editor.fontBigger', category: 'View', title: 'Make editor text bigger', keybinding: 'mod+=', run: () => s().setFlair({ fontSize: Math.min(28, s().flair.fontSize + 1) }) },
    { id: 'editor.fontSmaller', category: 'View', title: 'Make editor text smaller', keybinding: 'mod+-', run: () => s().setFlair({ fontSize: Math.max(9, s().flair.fontSize - 1) }) },
    { id: 'editor.focus', category: 'View', title: 'Focus the active editor', run: () => activeEditor()?.focus() },
    { id: 'settings.reset', category: 'Preferences', title: 'Reset editor settings to defaults', run: () => s().resetFlair() },

    // Terminal
    { id: 'terminal.clear', category: 'Terminal', title: 'Clear terminal', run: () => terminalBridge.clear() },
    { id: 'terminal.reconnect', category: 'Terminal', title: 'Reconnect to the local shell', run: () => terminalBridge.reconnect() },
    { id: 'output.clear', category: 'Output', title: 'Clear output', run: () => s().clearOutput() },
  ];
}
