import React, { useState } from 'react';
import { Check, Copy, Download, Feather, Volume2, VolumeX, X } from 'lucide-react';
import { soundEngine } from '../../audio/soundEngine';
import type { RoomState } from '../../types/state';
import { downloadTextFile } from '../../utils/storage';

interface WriterDrawerProps {
  open: boolean;
  onClose: () => void;
  room: RoomState;
  userId: 'userA' | 'userB';
  accentColor: string;
  keySounds: boolean;
  wordGoal: number;
  onUpdateNote: (scope: 'shared' | 'userA' | 'userB', content: string) => void;
  onToggleKeySounds: () => void;
  onUpdateWordGoal: (goal: number) => void;
}

export const WriterDrawer: React.FC<WriterDrawerProps> = ({
  open,
  onClose,
  room,
  userId,
  accentColor,
  keySounds,
  wordGoal,
  onUpdateNote,
  onToggleKeySounds,
  onUpdateWordGoal,
}) => {
  const [scope, setScope] = useState<'shared' | 'userA' | 'userB'>(userId);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const content = room.notes[scope] || '';
  const words = content.trim() ? content.trim().split(/\s+/).length : 0;
  const pct = Math.min(100, Math.round((words / Math.max(1, wordGoal)) * 100));

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore
    }
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-card drawer-wide" onClick={(e) => e.stopPropagation()} aria-label="Field Notes Writer">
        <div className="drawer-header">
          <div className="drawer-title-group">
            <Feather size={18} style={{ color: accentColor }} />
            <h2>Field Notes</h2>
            <span className="muted-tiny">Distraction-free writing pad</span>
          </div>
          <button type="button" className="drawer-close" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="writer-toolbar">
          <div className="split-mode-toggle">
            <button type="button" className={scope === userId ? 'active' : ''} onClick={() => setScope(userId)}>
              My Notes
            </button>
            <button type="button" className={scope === 'shared' ? 'active' : ''} onClick={() => setScope('shared')}>
              Shared Log
            </button>
          </div>
          <div className="writer-tools">
            <button
              type="button"
              className="dock-icon-btn"
              onClick={onToggleKeySounds}
              title="Toggle soft key sounds"
            >
              {keySounds ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
            <button type="button" className="dock-icon-btn" onClick={handleCopy} title="Copy text">
              {copied ? <Check size={15} /> : <Copy size={15} />}
            </button>
            <button
              type="button"
              className="dock-icon-btn"
              onClick={() => downloadTextFile(`pomodora-notes-${new Date().toISOString().slice(0, 10)}.md`, content)}
              title="Download Markdown"
            >
              <Download size={15} />
            </button>
          </div>
        </div>

        <div className="writer-progress-bar">
          <div className="writer-progress-fill" style={{ width: `${pct}%`, backgroundColor: accentColor }} />
        </div>

        <textarea
          className="writer-textarea"
          autoFocus
          placeholder="Start writing… soft key sounds, calm autosave, synced across your devices."
          value={content}
          onChange={(e) => onUpdateNote(scope, e.target.value)}
          onKeyDown={(e) => {
            if (keySounds && (e.key.length === 1 || e.key === 'Enter' || e.key === 'Backspace')) {
              soundEngine.playSoftKey(e.key === ' ' ? 0.3 : 0.48);
            }
          }}
        />

        <div className="writer-footer">
          <span>
            <strong>{words}</strong> words · {content.length} chars
          </span>
          <label className="writer-goal-input">
            <span>Goal</span>
            <input
              type="number"
              min={50}
              max={20000}
              step={50}
              value={wordGoal}
              onChange={(e) => onUpdateWordGoal(Math.max(50, Number(e.target.value) || 500))}
            />
            <span style={{ color: accentColor }}>{pct}%</span>
          </label>
        </div>
      </aside>
    </div>
  );
};
