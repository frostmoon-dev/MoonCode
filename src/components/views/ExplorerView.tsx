import { AnimatePresence, motion } from 'motion/react';
import { ChevronRight, ChevronsDownUp, FilePlus2, FolderOpen, FolderPlus, Pencil, RotateCcw, Trash2, Copy } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { useStore, type FileNode } from '../../store';
import { FileIcon, FolderIcon } from '../../lib/fileIcon';
import { basename, dirname } from '../../lib/path';
import { IconButton } from '../ui/IconButton';
import { supportsFsAccess } from '../../fs/fsAccessProvider';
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

const ROW = 'group flex h-[22px] cursor-pointer items-center gap-1 pr-2 text-[13px] select-none';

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
        className="ml-1 h-[20px] min-w-0 flex-1 rounded-sm border border-accent bg-canvas px-1 text-[13px] text-fg outline-none"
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

  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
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
            className={`${ROW} ${isSelected ? 'bg-selection text-fg' : activePath === node.path ? 'text-fg' : 'text-fg/85 hover:bg-hover'}`}
            style={{ paddingLeft: depth * 12 + 8 }}
            onClick={() => {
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
                <motion.span animate={{ rotate: open ? 90 : 0 }} className="flex">
                  <ChevronRight className="h-3.5 w-3.5 text-muted" />
                </motion.span>
              )}
            </span>
            {isDir ? <FolderIcon open={open} /> : <FileIcon path={node.path} />}
            <span className={`ml-1 truncate ${status === 'A' ? 'text-success' : status === 'M' ? 'text-warning' : ''}`}>{name}</span>
            <span className="flex-1" />
            {dirty.has(node.path) && <span className="h-2 w-2 rounded-full bg-fg/70" title="Unsaved changes" />}
            {status && <span className={`w-3 text-center font-mono text-[10px] ${status === 'A' ? 'text-success' : 'text-warning'}`}>{status === 'A' ? 'U' : 'M'}</span>}
          </div>
          {isDir && (
            <AnimatePresence initial={false}>
              {open && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="relative overflow-hidden"
                >
                  <span className="absolute top-0 bottom-0 w-px bg-line" style={{ left: depth * 12 + 15 }} />
                  {renderCreate(node.path, depth + 1)}
                  {renderNodes(children, depth + 1)}
                </motion.div>
              )}
            </AnimatePresence>
          )}
        </div>
      );
    });

  const menuItems = menu
    ? [
        ...(menu.node === null || menu.node.kind === 'dir'
          ? [
              { label: 'New File…', Icon: FilePlus2, run: () => st().startCreate('file', menu.node?.path ?? '') },
              { label: 'New Folder…', Icon: FolderPlus, run: () => st().startCreate('dir', menu.node?.path ?? '') },
            ]
          : []),
        ...(menu.node
          ? [
              { label: 'Rename', Icon: Pencil, hint: 'F2', run: () => st().setRenamingPath(menu.node!.path) },
              { label: 'Copy Relative Path', Icon: Copy, run: () => void navigator.clipboard?.writeText(menu.node!.path) },
              { label: 'Delete', Icon: Trash2, hint: 'Del', danger: true, run: () => void askDelete(menu.node!) },
            ]
          : []),
      ]
    : [];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex h-7 shrink-0 items-center gap-0.5 pr-2 pl-4">
        <span className="flex-1 truncate text-[11px] font-bold tracking-wide text-fg/80 uppercase">{workspace?.name ?? 'No workspace'}</span>
        <IconButton label="New File…" onClick={() => st().startCreate('file')}>
          <FilePlus2 className="h-4 w-4" />
        </IconButton>
        <IconButton label="New Folder…" onClick={() => st().startCreate('dir')}>
          <FolderPlus className="h-4 w-4" />
        </IconButton>
        <IconButton label={supportsFsAccess() ? 'Open Local Folder…' : 'Open Local Folder (Chrome/Edge only)'} onClick={() => st().openLocalFolder()}>
          <FolderOpen className="h-4 w-4" />
        </IconButton>
        <IconButton label="Restore Sample Workspace" onClick={() => st().resetSampleWorkspace()}>
          <RotateCcw className="h-3.5 w-3.5" />
        </IconButton>
        <IconButton label="Collapse Folders" onClick={() => useStore.setState({ expanded: {} })}>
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
        {tree.length === 0 && !create && <p className="px-4 py-3 text-xs text-muted">This folder is empty.</p>}
      </div>

      <AnimatePresence>
        {menu && (
          <motion.ul
            role="menu"
            className="glass fixed z-50 min-w-[200px] rounded-lg border border-line bg-elevated p-1 shadow-2xl"
            style={{ left: Math.min(menu.x, window.innerWidth - 220), top: Math.min(menu.y, window.innerHeight - 200) }}
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.1 }}
            onMouseDown={(e) => e.stopPropagation()}
          >
            {menuItems.map((item) => (
              <li key={item.label}>
                <button
                  role="menuitem"
                  className={`flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12.5px] hover:bg-accent hover:text-accent-fg ${
                    'danger' in item && item.danger ? 'text-danger' : 'text-fg'
                  }`}
                  onClick={() => {
                    setMenu(null);
                    item.run();
                  }}
                >
                  <item.Icon className="h-3.5 w-3.5" />
                  <span className="flex-1">{item.label}</span>
                  {'hint' in item && <span className="text-[10px] opacity-60">{item.hint}</span>}
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  );
}
