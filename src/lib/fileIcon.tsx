import { Braces, File, FileCode2, FileJson, FileText, Folder, FolderOpen, Globe, Image, Palette, Settings2, Terminal } from 'lucide-react';
import { useStore } from '../store';
import { resolveIconFromTheme, type ConvertedIconTheme } from '../extensions/vsix';
import { basename, extname } from './path';

const BY_EXT: Record<string, { Icon: typeof File; color: string }> = {
  '.ts': { Icon: FileCode2, color: '#4f9cf9' },
  '.tsx': { Icon: FileCode2, color: '#38bdf8' },
  '.js': { Icon: FileCode2, color: '#facc15' },
  '.jsx': { Icon: FileCode2, color: '#fbbf24' },
  '.mjs': { Icon: FileCode2, color: '#facc15' },
  '.json': { Icon: FileJson, color: '#eab308' },
  '.md': { Icon: FileText, color: '#94a3b8' },
  '.css': { Icon: Palette, color: '#a78bfa' },
  '.scss': { Icon: Palette, color: '#f472b6' },
  '.html': { Icon: Globe, color: '#fb923c' },
  '.py': { Icon: FileCode2, color: '#60a5fa' },
  '.rs': { Icon: FileCode2, color: '#f97316' },
  '.go': { Icon: FileCode2, color: '#22d3ee' },
  '.sh': { Icon: Terminal, color: '#4ade80' },
  '.yml': { Icon: Settings2, color: '#f87171' },
  '.yaml': { Icon: Settings2, color: '#f87171' },
  '.svg': { Icon: Image, color: '#fbbf24' },
  '.png': { Icon: Image, color: '#a3e635' },
};

function useActiveIconTheme(): ConvertedIconTheme | null {
  return useStore((s) => {
    const id = s.activeIconThemeId;
    if (!id) return null;
    for (const ext of s.installedExtensions) {
      if (!ext.enabled || !ext.iconThemes?.length) continue;
      const hit = ext.iconThemes.find((t) => t.id === id);
      if (hit) return hit.theme;
    }
    return null;
  });
}

export function FileIcon({ path, className = 'h-4 w-4' }: { path: string; className?: string }) {
  const iconTheme = useActiveIconTheme();
  const name = basename(path);
  if (iconTheme) {
    const src = resolveIconFromTheme(iconTheme, name, 'file');
    if (src) return <img src={src} alt="" aria-hidden className={`${className} shrink-0 object-contain`} />;
  }
  const lower = name.toLowerCase();
  if (lower === 'package.json' || lower.startsWith('tsconfig')) return <Braces className={className} style={{ color: '#f59e0b' }} />;
  const hit = BY_EXT[extname(path)];
  const Icon = hit?.Icon ?? File;
  return <Icon className={className} style={{ color: hit?.color ?? 'var(--muted)' }} />;
}

export function FolderIcon({ open, name, className = 'h-4 w-4' }: { open: boolean; name?: string; className?: string }) {
  const iconTheme = useActiveIconTheme();
  if (iconTheme) {
    const src = resolveIconFromTheme(iconTheme, name ?? '', 'dir', open);
    if (src) return <img src={src} alt="" aria-hidden className={`${className} shrink-0 object-contain`} />;
  }
  const Icon = open ? FolderOpen : Folder;
  return <Icon className={className} style={{ color: 'var(--accent)' }} />;
}
