import type { TaskRecord } from "../../shared/types.ts";
import { moveBefore, moveBy } from "../utils/task-order.ts";
import { SubtaskRow } from "./SubtaskRow.tsx";

export function SubtaskList({ task, onRename, onToggle, onOrder }: {
  task: TaskRecord; onRename: (id: string, title: string) => void; onToggle: (id: string) => void; onOrder: (ids: string[]) => void;
}) {
  const items = [...task.subtasks].sort((a, b) => a.order - b.order);
  const ids = items.map(item => item.id);
  return <>{items.map((subtask, index) => <SubtaskRow key={subtask.id} subtask={subtask}
    onRename={title => onRename(subtask.id, title)} onToggle={() => onToggle(subtask.id)}
    order={{ list: `subtasks:${task.id}`, first: index === 0, last: index === items.length - 1,
      onMove: delta => onOrder(moveBy(ids, subtask.id, delta)),
      onDrop: (source,after) => onOrder(moveBefore(ids, source, after?ids[index+1]??null:subtask.id)),
    }} />)}</>;
}
