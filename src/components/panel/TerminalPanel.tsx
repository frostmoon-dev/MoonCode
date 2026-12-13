import { useEffect, useRef } from 'react';
import { Terminal } from '@xterm/xterm';
import { FitAddon } from '@xterm/addon-fit';
import { WebglAddon } from '@xterm/addon-webgl';
import '@xterm/xterm/css/xterm.css';
import { useStore } from '../../store';
import { useTheme } from '../../hooks';
import { getTheme } from '../../themes/presets';
import { FONT_CHOICES } from '../../store/flairSlice';
import { connectPty, type PtyConnection } from '../../terminal/ptyClient';
import { SimulatedShell } from '../../terminal/simulatedShell';
import { LineEditor } from '../../terminal/lineEditor';
import { terminalBridge } from '../../terminal/bridge';

/**
 * Solid background unless glass mode is on: WebGL glyphs drawn on a
 * transparent canvas lose contrast, especially on light themes.
 */
function terminalTheme(themeId: string, glass: boolean) {
  const t = getTheme(themeId);
  return { ...t.terminal, background: glass ? '#00000000' : t.ui.surface };
}

/**
 * xterm.js terminal. Connects to the local node-pty bridge when it is running
 * and falls back to the in-browser simulated shell when it is not.
 */
export function TerminalPanel({ visible }: { visible: boolean }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const termRef = useRef<Terminal | null>(null);
  const fitRef = useRef<FitAddon | null>(null);
  const connRef = useRef<PtyConnection | null>(null);
  const theme = useTheme();
  const fontId = useStore((s) => s.flair.fontId);
  const fontSize = useStore((s) => s.flair.fontSize);
  const glass = useStore((s) => s.flair.glass);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const st = useStore.getState;
    const flair = st().flair;
    const term = new Terminal({
      fontFamily: FONT_CHOICES.find((f) => f.id === flair.fontId)?.stack,
      fontSize: Math.max(11, flair.fontSize - 1),
      lineHeight: 1.25,
      cursorBlink: true,
      cursorStyle: 'bar',
      allowTransparency: true,
      allowProposedApi: true,
      scrollback: 5000,
      theme: terminalTheme(flair.themeId, flair.glass),
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(host);
    try {
      const webgl = new WebglAddon();
      webgl.onContextLoss(() => webgl.dispose());
      term.loadAddon(webgl);
    } catch {
      // WebGL unavailable: xterm keeps its DOM renderer.
    }
    termRef.current = term;
    fitRef.current = fit;
    try {
      fit.fit();
    } catch {
      /* host not laid out yet */
    }

    let disposed = false;
    let handleInput: (data: string) => void = () => {};
    const dataSub = term.onData((d) => handleInput(d));

    const startSimulated = (banner: boolean) => {
      const shell = new SimulatedShell(term);
      handleInput = (d) => shell.input(d);
      st().setTerminalMode('simulated');
      shell.start(banner);
    };

    const connect = async () => {
      connRef.current?.close();
      connRef.current = null;
      st().setTerminalMode('connecting');
      handleInput = () => {};
      let pipeEditor: LineEditor | null = null;
      try {
        const conn = await connectPty(
          { cols: term.cols, rows: term.rows },
          (data) => {
            if (pipeEditor) {
              term.write('\r\x1b[2K' + data.replace(/\r?\n/g, '\r\n'));
              pipeEditor.refresh();
            } else term.write(data);
          },
          (code) => {
            if (disposed) return;
            connRef.current = null;
            term.write(`\r\n\x1b[2m[shell exited${code !== null ? ` with code ${code}` : ''}; switching to the simulated shell. Run "Terminal: Reconnect" to try again]\x1b[0m\r\n`);
            startSimulated(false);
          },
        );
        if (disposed) {
          conn.close();
          return;
        }
        connRef.current = conn;
        st().setTerminalMode('pty');
        st().log('info', `Terminal connected: ${conn.shell} (${conn.mode}) in ${conn.cwd}`);
        if (conn.mode === 'pty') {
          handleInput = (d) => conn.send({ type: 'input', data: d });
          conn.send({ type: 'resize', cols: term.cols, rows: term.rows });
        } else {
          // Bridge without node-pty: line-buffered pipes, so edit lines locally.
          const editor = new LineEditor(term, (line) => {
            conn.send({ type: 'input', data: line + '\n' });
            editor.start('\x1b[33m❯\x1b[0m ');
          }, undefined, () => conn.send({ type: 'input', data: '\x03' }));
          pipeEditor = editor;
          handleInput = (d) => editor.handle(d);
          term.writeln('\x1b[2m(bridge is running without node-pty: line mode, no full-screen apps)\x1b[0m');
          editor.start('\x1b[33m❯\x1b[0m ');
        }
      } catch {
        if (!disposed) startSimulated(true);
      }
    };

    void connect();

    const detach = terminalBridge.attach({
      clear: () => term.clear(),
      reconnect: () => {
        term.write('\x1b[2J\x1b[3J\x1b[H');
        void connect();
      },
      focus: () => term.focus(),
    });

    const ro = new ResizeObserver(() => {
      if (!host.offsetWidth || !host.offsetHeight) return;
      try {
        fit.fit();
        connRef.current?.send({ type: 'resize', cols: term.cols, rows: term.rows });
      } catch {
        /* ignore transient layout states */
      }
    });
    ro.observe(host);

    return () => {
      disposed = true;
      ro.disconnect();
      detach();
      dataSub.dispose();
      connRef.current?.close();
      term.dispose();
      termRef.current = null;
    };
  }, []);

  // Live theme / font sync.
  useEffect(() => {
    const term = termRef.current;
    if (!term) return;
    term.options.theme = terminalTheme(theme.id, glass);
    term.options.fontFamily = FONT_CHOICES.find((f) => f.id === fontId)?.stack;
    term.options.fontSize = Math.max(11, fontSize - 1);
    try {
      fitRef.current?.fit();
    } catch {
      /* ignore */
    }
  }, [theme, fontId, fontSize, glass]);

  useEffect(() => {
    if (visible) requestAnimationFrame(() => {
      try {
        fitRef.current?.fit();
      } catch {
        /* ignore */
      }
      termRef.current?.focus();
    });
  }, [visible]);

  return <div ref={hostRef} className="h-full w-full" />;
}
