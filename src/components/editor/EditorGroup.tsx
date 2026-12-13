import { useStore, type EditorGroup } from '../../store';
import { TabBar } from './TabBar';
import { Breadcrumbs } from './Breadcrumbs';
import { CodeEditor } from './CodeEditor';
import { DiffView } from './DiffView';
import { Welcome } from './Welcome';

export function EditorGroupView({ group }: { group: EditorGroup }) {
  const isActive = useStore((s) => s.activeGroupId === group.id);
  const multi = useStore((s) => s.groups.length > 1);
  const focusGroup = useStore((s) => s.focusGroup);
  const tab = group.tabs.find((t) => t.id === group.activeTabId) ?? null;

  return (
    <section
      aria-label="Editor group"
      className={`relative flex h-full min-h-0 min-w-0 flex-col ${multi && !isActive ? 'opacity-[0.92]' : ''}`}
      onMouseDownCapture={() => focusGroup(group.id)}
      onFocusCapture={() => focusGroup(group.id)}
    >
      <TabBar group={group} isActive={isActive} />
      {tab ? (
        <>
          <Breadcrumbs path={tab.path} kind={tab.kind} />
          <div className="relative min-h-0 flex-1">
            {tab.kind === 'diff' ? <DiffView key={tab.id} path={tab.path} /> : <CodeEditor groupId={group.id} path={tab.path} />}
          </div>
        </>
      ) : (
        <Welcome />
      )}
    </section>
  );
}
