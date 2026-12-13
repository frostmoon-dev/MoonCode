/** Lets commands reach the mounted terminal without importing xterm everywhere. */
interface TerminalHandle {
  clear: () => void;
  reconnect: () => void;
  focus: () => void;
}

let handle: TerminalHandle | null = null;

export const terminalBridge = {
  attach(h: TerminalHandle) {
    handle = h;
    return () => {
      if (handle === h) handle = null;
    };
  },
  clear: () => handle?.clear(),
  reconnect: () => handle?.reconnect(),
  focus: () => handle?.focus(),
};
