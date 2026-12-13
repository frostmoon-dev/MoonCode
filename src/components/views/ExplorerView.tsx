import { ChevronDown, ChevronRight, ChevronsDownUp, FilePlus2, FolderGit2, FolderPlus, GitBranchPlus, Pencil, RotateCcw, Trash2, Copy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useStore, type FileNode } from '../../store';
import { FileIcon, FolderIcon } from '../../lib/fileIcon';
import { basename, dirname } from '../../lib/path';
import { IconButton } from '../ui/IconButton';
import { useChanges } from '../../hooks';

interface TreeNode {
  node: FileNode;
  children: TreeNode[];
}

function buildTree(entries: Record<string, FileNode>): TreeNode[] {
  const byParent = new Map<string, FileNode[]>();
  for (const n of Object.values(entries)) {
    const p = dirname(n.path);
    if (!byParent.has(p)) byParent.set(p, []);
    byParent.get(p)!.push(n);
  }
  const make = (parent: string): TreeNode[] =>
    (byParent.get(parent) ?? [])
      .sort((a, b) => (a.kind === b.kind ? a.path.localeCompare(b.path, undefined, { sensitivity: 'base' }) : a.kind === 'dir' ? -1 : 1))
      .map((node) => ({ node, children: node.kind === 'dir' ? make(node.path) : [] }));
  return make('');
}

const ROW = 'row group';

function InlineInput({ depth, kind, initial, onSubmit, onCancel }: {
  depth: number;
  kind: 'file' | 'dir';
  initial?: string;
  onSubmit: (name: string) => void;
  onCancel: () => void;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    // Select the name without its extension, like VS Code.
    const dot = initial ? initial.lastIndexOf('.') : -1;
    el.setSelectionRange(0, dot > 0 ? dot : (initial?.length ?? 0));
  }, [initial]);

  const finish = (submit: boolean) => {
    if (done.current) return;
    done.current = true;
    const v = ref.current?.value.trim() ?? '';
    if (submit && v) onSubmit(v);
    else onCancel();
  };
  const onKey = (e: ReactKeyboardEvent) => {
    e.stopPropagation();
    if (e.key === 'Enter') finish(true);
    if (e.key === 'Escape') finish(false);
  };

  return (
    <div className={ROW} style={{ paddingLeft: depth * 12 + 8 }}>
      <span className="w-4" />
      {kind === 'dir' ? <FolderIcon open={false} /> : <FileIcon path={initial ?? ''} />}
      <input
        ref={ref}
        defaultValue={initial}
        aria-label={kind === 'dir' ? 'Folder name' : 'File name'}
        onKeyDown={onKey}
        onBlur={() => finish(true)}
        data-inline
        className="ml-1 h-6 min-w-0 flex-1 rounded-[var(--r-sm)] border border-accent bg-surface px-2 text-[length:var(--t-ui)] text-ink outline-none"
      />
    </div>
  );
}

interface MenuState {
  x: number;
  y: number;
  node: FileNode | null;
}

export function ExplorerView() {
  const entries = useStore((s) => s.entries);
  const expanded = useStore((s) => s.expanded);
  const selected = useStore((s) => s.selectedPath);
  const workspace = useStore((s) => s.workspace);
  const create = useStore((s) => s.explorerCreate);
  const renaming = useStore((s) => s.renamingPath);
  const activePath = useStore((s) => s.activeTab()?.path);
  const st = useStore.getState;
  const tree = useMemo(() => buildTree(entries), [entries]);
  const changes = useChanges();
  const changeMap = useMemo(() => new Map(changes.map((c) => [c.path, c.status])), [changes]);
  const dirty = useMemo(() => new Set(Object.values(entries).filter((n) => n.content !== n.saved).map((n) => n.path)), [entries]);
  const [menu, setMenu] = useState<MenuState | null>(null);
  const longPress = useRef<ReturnType<typeof setTimeout>>(undefined);
  const pressed = useRef(false);

  useEffect(() => {
    if (!menu) return;
    // Ignore the mouse events a touch screen sends right after the long press that opened the menu.
    const openedAt = Date.now();
    const close = () => {
      if (Date.now() - openedAt > 400) setMenu(null);
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('blur', close);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('blur', close);
    };
  }, [menu]);

  const askDelete = async (node: FileNode) => {
    const ok = await st().confirm({
      title: `Delete ${node.kind === 'dir' ? 'folder' : 'file'} "${basename(node.path)}"?`,
      message:
        workspace?.kind === 'local'
          ? 'This permanently deletes it from your disk.'
          : node.kind === 'dir'
            ? 'The folder and everything in it will be removed from the workspace.'
            : 'The file will be removed from the workspace.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (ok) await st().deleteEntry(node.path);
  };

  const onKeyDown = (e: ReactKeyboardEvent) => {
    const node = selected ? entries[selected] : undefined;
    if (!node) return;
    if (e.key === 'F2') {
      e.preventDefault();
      st().setRenamingPath(node.path);
    } else if (e.key === 'Delete' || (e.key === 'Backspace' && (e.metaKey || e.ctrlKey))) {
      e.preventDefault();
      void askDelete(node);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (node.kind === 'dir') st().toggleExpanded(node.path);
      else void st().openFile(node.path);
    }
  };

  const renderCreate = (parent: string, depth: number) =>
    create && create.parent === parent ? (
      <InlineInput
        key="__create"
        depth={depth}
        kind={create.kind}
        onCancel={() => st().cancelCreate()}
        onSubmit={async (name) => {
          st().cancelCreate();
          const path = await st().createEntry(parent, name, create.kind);
          if (path && create.kind === 'file') await st().openFile(path);
        }}
      />
    ) : null;

  const renderNodes = (nodes: TreeNode[], depth: number) =>
    nodes.map(({ node, children }) => {
      const isDir = node.kind === 'dir';
      const open = !!expanded[node.path];
      const name = basename(node.path);
      if (renaming === node.path) {
        return (
          <InlineInput
            key={node.path}
            depth={depth}
            kind={node.kind}
            initial={name}
            onCancel={() => st().setRenamingPath(null)}
            onSubmit={async (newName) => {
              st().setRenamingPath(null);
              await st().renameEntry(node.path, newName);
            }}
          />
        );
      }
      const status = changeMap.get(node.path);
      const isSelected = selected === node.path;
      return (
        <div key={node.path}>
          <div
            role="treeitem"
            aria-expanded={isDir ? open : undefined}
            aria-selected={isSelected}
            className={`${ROW} ${activePath === node.path ? 'text-ink' : ''}`}
            style={{ paddingLeft: depth * 12 + 8 }}
            onPointerDown={(e) => {
              // Touch screens have no right-click: a long press opens the same menu.
              if (e.pointerType !== 'touch') return;
              const { clientX: x, clientY: y } = e;
              clearTimeout(longPress.current);
              longPress.current = setTimeout(() => {
                pressed.current = true;
                st().setSelectedPath(node.path);
                setMenu({ x, y, node });
              }, 550);
            }}
            onPointerUp={() => clearTimeout(longPress.current)}
            onPointerCancel={() => clearTimeout(longPress.current)}
            onPointerMove={(e) => {
              if (Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clearTimeout(longPress.current);
            }}
            onClick={() => {
              if (pressed.current) {
                pressed.current = false;
                return;
              }
              st().setSelectedPath(node.path);
              if (isDir) st().toggleExpanded(node.path);
              else void st().openFile(node.path);
            }}
            onContextMenu={(e) => {
              e.preventDefault();
              st().setSelectedPath(node.path);
              setMenu({ x: e.clientX, y: e.clientY, node });
            }}
          >
            <span className="flex w-4 justify-center">
              {isDir && (
                <ChevronRight className={`h-4 w-4 text-muted ${open ? 'rotate-90' : ''}`} />
              )}
            </span>
            {isDir ? <FolderIcon open={open} name={name} /> : <FileIcon path={node.path} />}
            <span className={`ml-1 truncate ${status === 'A' ? 'text-ok' : status === 'M' ? 'spark' : ''}`}>{name}</span>
            <span className="flex-1" />
            {dirty.has(node.path) && <span className="h-2 w-2 shrink-0 rounded-full bg-ink/70" title="Unsaved changes" />}
            {status && <span className={`num w-3 shrink-0 text-center text-[11px] ${status === 'A' ? 'text-ok' : 'spark'}`}>{status === 'A' ? 'U' : 'M'}</span>}
          </div>
          {isDir && (
            open && (
              <div role="group" className="relative">
                <span aria-hidden className="absolute top-0 bottom-0 w-px bg-line-quiet" style={{ left: depth * 12 + 24 }} />
                {renderCreate(node.path, depth + 1)}
                {renderNodes(children, depth + 1)}
              </div>
            )
          )}
        </div>
      );
    });

  const menuItems = menu
    ? [
        ...(menu.node === null || menu.node.kind === 'dir'
          ? [
              { label: 'New file…', Icon: FilePlus2, run: () => st().startCreate('file', menu.node?.path ?? '') },
              { label: 'New folder…', Icon: FolderPlus, run: () => st().startCreate('dir', menu.node?.path ?? '') },
            ]
          : []),
        ...(menu.node
          ? [
              { label: 'Rename', Icon: Pencil, hint: 'F2', run: () => st().setRenamingPath(menu.node!.path) },
              { label: 'Copy relative path', Icon: Copy, run: () => void navigator.clipboard?.writeText(menu.node!.path) },
              { label: 'Delete', Icon: Trash2, hint: 'Del', danger: true, run: () => void askDelete(menu.node!) },
            ]
          : []),
      ]
    : [];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-10 shrink-0 items-center gap-1 pr-2 pl-4">
        <button
          type="button"
          className="ws-btn -ml-2 flex min-w-0 flex-1 items-center gap-1 rounded-[var(--r-sm)] px-2 text-left text-[length:var(--t-sm)] font-semibold text-narration hover:bg-fill hover:text-ink"
          title="Switch workspace or clone a repository"
          onClick={() => st().setGitDialog('workspaces')}
        >
          {workspace?.kind === 'git' && <FolderGit2 className="h-4 w-4 shrink-0 text-accent" strokeWidth={1.75} />}
          <span className="truncate">{workspace?.name ?? 'No workspace'}</span>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted" />
        </button>
        <IconButton label="New file…" onClick={() => st().startCreate('file')}>
          <FilePlus2 className="h-4 w-4" />
        </IconButton>
        <IconButton label="New folder…" onClick={() => st().startCreate('dir')}>
          <FolderPlus className="h-4 w-4" />
        </IconButton>
        <IconButton label="Clone a repository…" onClick={() => st().setGitDialog('clone')}>
          <GitBranchPlus className="h-4 w-4" />
        </IconButton>
        {workspace?.kind === 'memory' && (
          <IconButton label="Restore the sample workspace" onClick={() => st().resetSampleWorkspace()}>
            <RotateCcw className="h-4 w-4" />
          </IconButton>
        )}
        <IconButton label="Collapse folders" onClick={() => useStore.setState({ expanded: {} })}>
          <ChevronsDownUp className="h-4 w-4" />
        </IconButton>
      </div>
      <div
        role="tree"
        aria-label="Files"
        tabIndex={0}
        onKeyDown={onKeyDown}
        className="min-h-0 flex-1 overflow-auto pb-6 outline-none"
        onContextMenu={(e) => {
          if (e.target === e.currentTarget) {
            e.preventDefault();
            setMenu({ x: e.clientX, y: e.clientY, node: null });
          }
        }}
      >
        {renderCreate('', 0)}
        {renderNodes(tree, 0)}
        {tree.length === 0 && !create && <p className="hint px-4 py-3">This folder is empty.</p>}
      </div>

      {menu && (
          <ul
            role="menu"
            className="fixed z-50 min-w-[220px] rounded-[var(--r-md)] border border-line-control bg-raised p-1 raise-lg"
            style={{ left: Math.min(menu.x, window.innerWidth - 230), top: Math.min(menu.y, window.innerHeight - 220) }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {menuItems.map((item) => (
              <li key={item.label}>
                <button
                  role="menuitem"
                  className={`menu-item flex min-h-9 w-full items-center gap-2 rounded-[var(--r-xs)] px-3 text-left text-[length:var(--t-ui)] hover:bg-fill ${
                    'danger' in item && item.danger ? 'text-danger' : 'text-ink'
                  }`}
                  onClick={() => {
                    setMenu(null);
                    item.run();
                  }}
                >
                  <item.Icon className="h-4 w-4" strokeWidth={1.75} />
                  <span className="flex-1">{item.label}</span>
                  {'hint' in item && <span className="num text-[length:var(--t-xs)] text-muted">{item.hint}</span>}
                </button>
              </li>
            ))}
          </ul>
      )}
    </div>
  );
}
