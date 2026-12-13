import { motion } from 'motion/react';
import { RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import { useStore } from '../../store';
import { THEMES, type ThemePreset } from '../../themes/presets';
import { FONT_CHOICES, type FontId } from '../../store/flairSlice';
import { Slider } from '../ui/Slider';
import { Toggle } from '../ui/Toggle';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mb-4">
      <h3 className="mb-1 text-[11px] font-bold tracking-wide text-fg/80 uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** A miniature workbench painted in the preset's own colors. */
function ThemeCard({ theme, active, onSelect }: { theme: ThemePreset; active: boolean; onSelect: () => void }) {
  const u = theme.ui;
  const syn = theme.monaco.colors;
  const tok = (t: string) => '#' + (theme.monaco.rules.find((r) => r.token === t)?.foreground ?? '888888');
  return (
    <motion.button
      type="button"
      onClick={onSelect}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.97 }}
      aria-pressed={active}
      className="relative overflow-hidden rounded-lg text-left"
      title={theme.description}
    >
      {active && <motion.span layoutId="theme-ring" className="absolute inset-0 z-10 rounded-lg ring-2 ring-accent" />}
      <div className="flex h-[62px] border border-black/20" style={{ background: u.canvas }}>
        <div className="w-2.5" style={{ background: u.surface }} />
        <div className="w-8 border-r" style={{ background: u.surface, borderColor: u.line }}>
          {[0, 1, 2].map((i) => (
            <div key={i} className="mx-1 mt-1.5 h-1 rounded" style={{ background: i === 0 ? u.accent : u.muted, opacity: i === 0 ? 1 : 0.5 }} />
          ))}
        </div>
        <div className="flex-1 px-1.5 pt-1.5" style={{ background: syn['editor.background'] }}>
          <div className="flex gap-1">
            <span className="h-1 w-3 rounded" style={{ background: tok('keyword') }} />
            <span className="h-1 w-5 rounded" style={{ background: tok('identifier.function') }} />
          </div>
          <div className="mt-1 ml-2 flex gap-1">
            <span className="h-1 w-4 rounded" style={{ background: tok('type') }} />
            <span className="h-1 w-6 rounded" style={{ background: tok('string') }} />
          </div>
          <div className="mt-1 ml-2 flex gap-1">
            <span className="h-1 w-2 rounded" style={{ background: tok('number') }} />
            <span className="h-1 w-5 rounded" style={{ background: tok('comment') }} />
          </div>
        </div>
      </div>
      <div className="h-1.5" style={{ background: u.status }} />
      <div className="border-x border-b border-line bg-surface-2/70 px-2 py-1">
        <span className="block truncate text-[11.5px] font-medium text-fg">{theme.name}</span>
      </div>
    </motion.button>
  );
}

export function FlairView() {
  const flair = useStore((s) => s.flair);
  const setFlair = useStore((s) => s.setFlair);
  const applyPreset = useStore((s) => s.applyThemePreset);
  const reset = useStore((s) => s.resetFlair);

  return (
    <div className="min-h-0 flex-1 overflow-auto px-3 pb-8">
      <Section title="Theme">
        <div className="grid grid-cols-2 gap-2">
          {THEMES.map((t) => (
            <ThemeCard key={t.id} theme={t} active={flair.themeId === t.id} onSelect={() => applyPreset(t.id)} />
          ))}
        </div>
        <p className="mt-2 text-[11px] text-muted">Themes restyle the workbench, editor syntax and terminal together.</p>
      </Section>

      <Section title="Glass panels">
        <Toggle label="Translucent glass" description="Frosted, see-through panels with backdrop blur." checked={flair.glass} onChange={(glass) => setFlair({ glass })} />
        <Slider label="Backdrop blur" value={flair.blur} min={0} max={40} disabled={!flair.glass} onChange={(blur) => setFlair({ blur })} format={(v) => `${v}px`} />
        <Slider
          label="Panel opacity"
          value={flair.panelOpacity}
          min={0.3}
          max={1}
          step={0.01}
          disabled={!flair.glass}
          onChange={(panelOpacity) => setFlair({ panelOpacity })}
          format={(v) => `${Math.round(v * 100)}%`}
        />
      </Section>

      <Section title="Ambient glow">
        <Toggle label="Background glow" description="Slow, theme-colored light behind the workbench." checked={flair.glow} onChange={(glow) => setFlair({ glow })} />
        <Slider
          label="Glow strength"
          value={flair.glowStrength}
          min={0.05}
          max={1}
          step={0.01}
          disabled={!flair.glow}
          onChange={(glowStrength) => setFlair({ glowStrength })}
          format={(v) => `${Math.round(v * 100)}%`}
        />
      </Section>

      <Section title="Editor font">
        <label className="block py-1.5">
          <span className="mb-1 block text-[12.5px] text-fg">Font family</span>
          <select
            value={flair.fontId}
            onChange={(e) => setFlair({ fontId: e.target.value as FontId })}
            className="h-7 w-full rounded-md border border-line bg-canvas px-2 text-[12.5px] text-fg outline-none focus:border-accent"
          >
            {FONT_CHOICES.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <div
          className="my-1 rounded-md border border-line bg-canvas/60 px-2.5 py-2 text-[13px] text-fg"
          style={{ fontFamily: 'var(--mc-font-mono)', fontVariantLigatures: flair.ligatures ? 'normal' : 'none', fontFeatureSettings: flair.ligatures ? '"calt", "liga"' : '"calt" 0, "liga" 0' }}
        >
          {'const ok = a => a !== null && a >= 0;'}
        </div>
        <Slider label="Font size" value={flair.fontSize} min={10} max={24} onChange={(fontSize) => setFlair({ fontSize })} format={(v) => `${v}px`} />
        <Toggle label="Font ligatures" description="Render => !== >= as single glyphs." checked={flair.ligatures} onChange={(ligatures) => setFlair({ ligatures })} />
      </Section>

      <Section title="Cursor">
        <Toggle label="Smooth caret" description="Glide the caret between positions and fade its blink." checked={flair.smoothCaret} onChange={(smoothCaret) => setFlair({ smoothCaret })} />
        <Toggle label="Cursor trail" description="A soft comet trail follows the caret as you type." checked={flair.caretTrail} onChange={(caretTrail) => setFlair({ caretTrail })} />
      </Section>

      <Section title="Motion">
        <Slider
          label="UI animation speed"
          value={flair.animSpeed}
          min={0}
          max={2}
          step={0.05}
          onChange={(animSpeed) => setFlair({ animSpeed })}
          format={(v) => (v === 0 ? 'Off' : `${v.toFixed(2)}×`)}
        />
      </Section>

      <button
        onClick={reset}
        className="flex h-7 w-full items-center justify-center gap-1.5 rounded-md border border-line text-[12.5px] text-muted transition hover:bg-hover hover:text-fg"
      >
        <RotateCcw className="h-3.5 w-3.5" /> Reset to defaults
      </button>
    </div>
  );
}
