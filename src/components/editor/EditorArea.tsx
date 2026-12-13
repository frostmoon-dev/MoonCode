import { Fragment } from 'react';
import { Group, Panel, Separator } from 'react-resizable-panels';
import { useStore } from '../../store';
import { EditorGroupView } from './EditorGroup';

export function EditorArea() {
  const groups = useStore((s) => s.groups);
  const orientation = useStore((s) => s.splitOrientation);

  if (groups.length === 1) return <EditorGroupView group={groups[0]} />;

  return (
    <Group key={`${orientation}-${groups.length}`} orientation={orientation} className="h-full w-full">
      {groups.map((g, i) => (
        <Fragment key={g.id}>
          {i > 0 && (
            <Separator
              className={`relative bg-transparent after:absolute after:inset-0 after:m-auto after:bg-line-quiet hover:after:bg-line-strong data-[separator=active]:after:bg-accent ${
                orientation === 'horizontal' ? 'w-2 after:w-px' : 'h-2 after:h-px'
              }`}
            />
          )}
          <Panel id={g.id} minSize={orientation === 'horizontal' ? 220 : 120} className="min-h-0 min-w-0">
            <EditorGroupView group={g} />
          </Panel>
        </Fragment>
      ))}
    </Group>
  );
}
