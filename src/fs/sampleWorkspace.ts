/**
 * The workspace shown on first load. Kept small but varied so IntelliSense,
 * cross-file imports, problems, diffs and the theme previews all have
 * something to show.
 */
export const SAMPLE_FILES: Record<string, string> = {
  'README.md': `# Lunar Tasks 🌙

A tiny task tracker used as MoonCode's sample workspace.

## Try these

- **Ctrl/Cmd + P**: jump to any file
- **Ctrl/Cmd + Shift + P**: run any IDE command
- **Ctrl/Cmd + S**: save the current file
- **Ctrl/Cmd + Backslash**: split the editor
- Open **src/playground.ts** and look at the Problems panel
- Edit a file, then open **Source Control** to see the diff
- Open the **Theme & Flair** panel (paint brush icon) to restyle the IDE live
`,
  'package.json': `{
  "name": "lunar-tasks",
  "version": "1.0.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc && vite build"
  },
  "dependencies": {
    "react": "^19.0.0",
    "react-dom": "^19.0.0"
  }
}
`,
  'tsconfig.json': `{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "jsx": "react-jsx",
    "strict": true
  },
  "include": ["src"]
}
`,
  'index.html': `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <title>Lunar Tasks</title>
    <link rel="stylesheet" href="/src/styles.css" />
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
`,
  'src/main.tsx': `import { createRoot } from 'react-dom/client';
import { App } from './App';

createRoot(document.getElementById('root')!).render(<App />);
`,
  'src/App.tsx': `import { useState } from 'react';
import { TaskList } from './components/TaskList';
import { createTask, type Task } from './models/task';
import { formatRelative } from './utils/time';

export function App() {
  const [tasks, setTasks] = useState<Task[]>([
    createTask('Map the far side of the moon'),
    createTask('Calibrate the lunar rover', 'high'),
  ]);
  const [draft, setDraft] = useState('');

  const add = () => {
    if (!draft.trim()) return;
    setTasks([...tasks, createTask(draft)]);
    setDraft('');
  };

  const toggle = (id: string) =>
    setTasks(tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));

  return (
    <main className="app">
      <h1>Lunar Tasks</h1>
      <p className="muted">Last updated {formatRelative(new Date())}</p>
      <div className="row">
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="New task…" />
        <button onClick={add}>Add</button>
      </div>
      <TaskList tasks={tasks} onToggle={toggle} />
    </main>
  );
}
`,
  'src/components/TaskList.tsx': `import type { Task } from '../models/task';

interface TaskListProps {
  tasks: Task[];
  onToggle: (id: string) => void;
}

export function TaskList({ tasks, onToggle }: TaskListProps) {
  if (tasks.length === 0) return <p className="muted">Nothing to do. Enjoy the view.</p>;

  return (
    <ul className="tasks">
      {tasks.map((task) => (
        <li key={task.id} className={task.done ? 'done' : ''} onClick={() => onToggle(task.id)}>
          <span className={'badge ' + task.priority}>{task.priority}</span>
          {task.title}
        </li>
      ))}
    </ul>
  );
}
`,
  'src/models/task.ts': `export type Priority = 'low' | 'normal' | 'high';

export interface Task {
  id: string;
  title: string;
  priority: Priority;
  done: boolean;
  createdAt: Date;
}

let nextId = 1;

/** Creates a new, not-yet-done task. */
export function createTask(title: string, priority: Priority = 'normal'): Task {
  return { id: String(nextId++), title, priority, done: false, createdAt: new Date() };
}

export function completed(tasks: Task[]): Task[] {
  return tasks.filter((t) => t.done);
}
`,
  'src/utils/time.ts': `const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
  ['second', 1_000],
];

const rtf = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

/** "just now", "5 minutes ago", "yesterday"… */
export function formatRelative(date: Date, now: Date = new Date()): string {
  const diff = date.getTime() - now.getTime();
  for (const [unit, ms] of UNITS) {
    if (Math.abs(diff) >= ms || unit === 'second') {
      return rtf.format(Math.round(diff / ms), unit);
    }
  }
  return 'just now';
}
`,
  'src/playground.ts': `/**
 * Playground: this file has deliberate mistakes.
 * Open the Problems panel (bottom) to see them, then fix them.
 */
import { createTask, completed } from './models/task';

const tasks = [createTask('Launch'), createTask('Land', 'urgent')];

const count: number = completed(tasks).length.toFixed(0);

console.log(\`Completed \${count} of \${tasks.length}\`);
`,
  'src/styles.css': `:root {
  --bg: #0b0e14;
  --fg: #e6e9f0;
  --accent: #8ab4ff;
}

.app {
  max-width: 480px;
  margin: 4rem auto;
  font-family: system-ui, sans-serif;
  color: var(--fg);
}

.tasks li.done {
  opacity: 0.5;
  text-decoration: line-through;
}

.badge.high {
  color: #ff6b81;
}
`,
};
