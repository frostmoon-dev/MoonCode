import { useId, type KeyboardEvent, type ReactNode } from 'react';
import { useStore } from '../../store';
import { FONT_CHOICES, type FontId } from '../../store/flairSlice';
import { setThemePref, useThemeMode, type ThemePref } from '../../themes/mode';
import { Slider } from '../ui/Slider';
import { Toggle } from '../ui/Toggle';

const MODES: { id: ThemePref; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="section-label mb-3">{title}</h3>
      {children}
    </section>
  );
}

function ModePicker() {
  const pref = useThemeMode((s) => s.pref);
  const mode = useThemeMode((s) => s.mode);
  const labelId = useId();
  const i = MODES.findIndex((m) => m.id === pref);

  // Radio group keys: arrows move and select.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!d) return;
    e.preventDefault();
    const next = MODES[(i + d + MODES.length) % MODES.length];
    setThemePref(next.id);
    (e.currentTarget.querySelector(`[data-mode="${next.id}"]`) as HTMLElement | null)?.focus();
  };

  return (
    <>
      <span id={labelId} className="sr-only">
        Colour mode
      </span>
      <div role="radiogroup" aria-labelledby={labelId} className="segmented" onKeyDown={onKeyDown}>
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            data-mode={m.id}
            aria-checked={pref === m.id}
            tabIndex={pref === m.id ? 0 : -1}
            onClick={() => setThemePref(m.id)}
          >
            {m.label}
          </button>
        ))}
      </div>
      <p className="hint mt-2">{pref === 'system' ? `Following your device (${mode}).` : `Always ${mode}.`}</p>
    </>
  );
}

export function AppearanceView() {
  const flair = useStore((s) => s.flair);
  const setFlair = useStore((s) => s.setFlair);
  const confirm = useStore((s) => s.confirm);
  const reset = useStore((s) => s.resetFlair);
  const installedExtensions = useStore((s) => s.installedExtensions);
  const activeEditorThemeId = useStore((s) => s.activeEditorThemeId);
  const activeIconThemeId = useStore((s) => s.activeIconThemeId);
  const setActiveEditorTheme = useStore((s) => s.setActiveEditorTheme);
  const setActiveIconTheme = useStore((s) => s.setActiveIconTheme);
  const installedThemes = installedExtensions.filter((e) => e.enabled).flatMap((e) => e.themes.map((t) => ({ ...t, extName: e.displayName })));
  const installedIconThemes = installedExtensions
    .filter((e) => e.enabled)
    .flatMap((e) => (e.iconThemes ?? []).map((t) => ({ ...t, extName: e.displayName })));
  const stack = FONT_CHOICES.find((f) => f.id === flair.fontId)?.stack;

  const onReset = async () => {
    const ok = await confirm({
      title: 'Reset editor settings?',
      message: 'Font, size, themes, and editor toggles go back to their defaults.',
      confirmLabel: 'Reset settings',
      danger: true,
    });
    if (ok) {
      reset();
      setActiveEditorTheme(null);
      setActiveIconTheme(null);
    }
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-auto px-4 pt-1 pb-8">
      <Section title="Colour mode">
        <ModePicker />
      </Section>

      {(installedThemes.length > 0 || installedIconThemes.length > 0) && (
        <Section title="Installed themes">
          <div className="flex flex-col gap-3">
            {installedThemes.length > 0 && (
              <div className="field">
                <label htmlFor="editor-theme-select">Editor colours</label>
                <select
                  id="editor-theme-select"
                  value={activeEditorThemeId ?? ''}
                  onChange={(e) => setActiveEditorTheme(e.target.value || null)}
                >
                  <option value="">Default (Black Diamond &amp; Odyssey)</option>
                  {installedThemes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label} — {t.extName}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {installedIconThemes.length > 0 && (
              <div className="field">
                <label htmlFor="icon-theme-select">File icons</label>
                <select
                  id="icon-theme-select"
                  value={activeIconThemeId ?? ''}
                  onChange={(e) => setActiveIconTheme(e.target.value || null)}
                >
                  <option value="">Default (Lucide)</option>
                  {installedIconThemes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.label} — {t.extName}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </Section>
      )}

      <Section title="Editor text">
        <div className="field mb-3">
          <label htmlFor="font-select">Font</label>
          <select id="font-select" value={flair.fontId} onChange={(e) => setFlair({ fontId: e.target.value as FontId })}>
            {FONT_CHOICES.map((f) => (
              <option key={f.id} value={f.id}>
                {f.label}
              </option>
            ))}
          </select>
        </div>
        <Slider label="Text size" value={flair.fontSize} min={9} max={28} onChange={(v) => setFlair({ fontSize: v })} format={(v) => `${v}px`} />
        <Toggle
          label="Ligatures"
          description="Join character pairs such as => into one symbol, in fonts that have them."
          checked={flair.ligatures}
          onChange={(v) => setFlair({ ligatures: v })}
        />
        <p
          aria-label="Preview"
          className="mt-2 rounded-[var(--r-sm)] bg-nm-concave px-4 py-3 recess-sm"
          style={{
            fontFamily: stack,
            fontSize: flair.fontSize,
            lineHeight: 1.55,
            fontVariantLigatures: flair.ligatures ? 'normal' : 'none',
          }}
        >
          {'const ok = (a) => a !== null && a >= 0;'}
        </p>
      </Section>

      <Section title="Editor">
        <Toggle label="Minimap" checked={flair.minimap} onChange={(v) => setFlair({ minimap: v })} />
        <Toggle label="Word wrap" checked={flair.wordWrap} onChange={(v) => setFlair({ wordWrap: v })} />
        <Toggle label="Sticky scroll" description="Keep the enclosing function or block in view while scrolling." checked={flair.stickyScroll} onChange={(v) => setFlair({ stickyScroll: v })} />
        <Toggle label="Bracket pair colours" checked={flair.bracketColors} onChange={(v) => setFlair({ bracketColors: v })} />
        <Toggle label="Format on save" checked={flair.formatOnSave} onChange={(v) => setFlair({ formatOnSave: v })} />
      </Section>

      <button type="button" className="btn btn-sm btn-danger self-start" onClick={onReset}>
        Reset editor settings
      </button>
    </div>
  );
}
