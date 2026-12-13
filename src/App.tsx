import Editor from '@monaco-editor/react';

const SAMPLE = `// MoonCode — Phase 1 boot check
interface Greeting {
  name: string;
}

export function greet({ name }: Greeting): string {
  return \`Hello, \${name}!\`;
}
`;

export function App() {
  return (
    <div className="flex h-full flex-col bg-canvas text-fg">
      <header className="flex h-9 items-center border-b border-line bg-surface px-3 font-ui text-xs text-muted">
        MoonCode · scaffold OK
      </header>
      <main className="min-h-0 flex-1">
        <Editor
          defaultLanguage="typescript"
          defaultPath="file:///boot.ts"
          defaultValue={SAMPLE}
          theme="vs-dark"
          options={{ fontFamily: 'var(--mc-font-mono)', fontLigatures: true, minimap: { enabled: true } }}
        />
      </main>
    </div>
  );
}
