import React, { useState } from 'react';
import { Check, CheckSquare, Plus, Trash2, X } from 'lucide-react';
import type { TaskItem } from '../../types/state';

interface TasksDrawerProps {
  open: boolean;
  onClose: () => void;
  tasks: TaskItem[];
  userId: 'userA' | 'userB';
  rounds: number;
  currentLegIndex: number;
  accentColor: string;
  onSetTasks: (tasks: TaskItem[]) => void;
}

export const TasksDrawer: React.FC<TasksDrawerProps> = ({
  open,
  onClose,
  tasks,
  userId,
  rounds,
  currentLegIndex,
  accentColor,
  onSetTasks,
}) => {
  const [text, setText] = useState('');
  const [scope, setScope] = useState<'shared' | 'userA' | 'userB'>('shared');
  const [legIndex, setLegIndex] = useState(currentLegIndex);

  if (!open) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = text.trim();
    if (!cleaned) return;
    onSetTasks([
      ...tasks,
      {
        id: `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        text: cleaned,
        done: false,
        scope,
        legIndex,
        createdAtMs: Date.now(),
      },
    ]);
    setText('');
  };

  const clearDone = () => onSetTasks(tasks.filter((t) => !t.done));

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-card" onClick={(e) => e.stopPropagation()} aria-label="Expedition Checkpoints">
        <div className="drawer-header">
          <div className="drawer-title-group">
            <CheckSquare size={18} style={{ color: accentColor }} />
            <h2>Checkpoints</h2>
            <span className="muted-tiny">
              {tasks.filter((t) => t.done).length}/{tasks.length} complete
            </span>
          </div>
          <button type="button" className="drawer-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="drawer-body">
          <form onSubmit={handleAdd} className="task-add-block">
            <input
              className="field-input"
              placeholder="What will you finish on this climb?"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
            <div className="task-add-meta">
              <select
                className="field-select-sm"
                value={scope}
                onChange={(e) => setScope(e.target.value as 'shared' | 'userA' | 'userB')}
              >
                <option value="shared">Shared</option>
                <option value={userId}>Just me</option>
              </select>
              <select
                className="field-select-sm"
                value={legIndex}
                onChange={(e) => setLegIndex(Number(e.target.value))}
              >
                {Array.from({ length: rounds }).map((_, i) => (
                  <option key={i} value={i}>
                    Focus Leg {i + 1}
                  </option>
                ))}
                <option value={-1}>Any leg</option>
              </select>
              <button type="submit" className="ctrl-btn ctrl-btn-primary" style={{ backgroundColor: accentColor, color: '#11141b' }}>
                <Plus size={14} /> Add
              </button>
            </div>
          </form>

          <div className="task-list">
            {tasks.length === 0 ? (
              <p className="muted-empty">No checkpoints yet. Add a clear target for your next leg.</p>
            ) : (
              tasks.map((t) => (
                <div key={t.id} className={`task-row ${t.done ? 'done' : ''}`}>
                  <button
                    type="button"
                    className="task-check"
                    style={t.done ? { backgroundColor: accentColor, borderColor: accentColor } : undefined}
                    onClick={() => onSetTasks(tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
                  >
                    {t.done && <Check size={12} color="#11141b" />}
                  </button>
                  <div className="task-text-wrap">
                    <span className="task-text">{t.text}</span>
                    <span className="task-meta-tag">
                      {t.scope === 'shared' ? 'Shared' : t.scope === userId ? 'Mine' : 'Partner'}
                      {t.legIndex >= 0 ? ` · Leg ${t.legIndex + 1}` : ''}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="task-del"
                    onClick={() => onSetTasks(tasks.filter((x) => x.id !== t.id))}
                    aria-label="Delete"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))
            )}
          </div>

          {tasks.some((t) => t.done) && (
            <button type="button" className="ghost-wide-btn" onClick={clearDone}>
              Clear completed checkpoints
            </button>
          )}
        </div>
      </aside>
    </div>
  );
};
