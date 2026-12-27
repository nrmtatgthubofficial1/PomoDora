import React, { useMemo, useState } from 'react';
import { BookOpen, Download, Flame, Mountain, Plus, Timer, X } from 'lucide-react';
import { WORLDS } from '../../data/worlds';
import type { JournalEntry, WorldId } from '../../types/state';
import { exportJournalCsv } from '../../utils/storage';

interface JournalDrawerProps {
  open: boolean;
  onClose: () => void;
  entries: JournalEntry[];
  activeUserId: 'userA' | 'userB';
  activeWorldId: WorldId;
  accentColor: string;
  onAddEntry: (entry: JournalEntry) => void;
}

export const JournalDrawer: React.FC<JournalDrawerProps> = ({
  open,
  onClose,
  entries,
  activeUserId,
  activeWorldId,
  accentColor,
  onAddEntry,
}) => {
  const [note, setNote] = useState('');
  const [mins, setMins] = useState(50);

  const stats = useMemo(() => {
    const totalMinutes = entries.reduce((sum, e) => sum + e.focusMinutes, 0);
    const totalRounds = entries.reduce((sum, e) => sum + e.roundsCompleted, 0);
    const peak = entries.reduce((m, e) => Math.max(m, e.peakElevation), 0);

    // Streak calculation (distinct days ending today/yesterday)
    const days = new Set(entries.map((e) => new Date(e.completedAtMs).toISOString().slice(0, 10)));
    let streak = 0;
    const cursor = new Date();
    for (let i = 0; i < 90; i++) {
      const key = cursor.toISOString().slice(0, 10);
      if (days.has(key)) {
        streak += 1;
      } else if (i > 0) {
        break;
      }
      cursor.setDate(cursor.getDate() - 1);
    }

    // Last 7 days bar chart
    const week: Array<{ label: string; minutes: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const dayMins = entries
        .filter((e) => new Date(e.completedAtMs).toISOString().slice(0, 10) === key)
        .reduce((s, e) => s + e.focusMinutes, 0);
      week.push({ label: d.toLocaleDateString(undefined, { weekday: 'short' }), minutes: dayMins });
    }
    const maxWeek = Math.max(60, ...week.map((w) => w.minutes));
    return { totalMinutes, totalRounds, peak, streak, week, maxWeek };
  }, [entries]);

  if (!open) return null;

  const handleLogManual = (e: React.FormEvent) => {
    e.preventDefault();
    const w = WORLDS[activeWorldId];
    onAddEntry({
      id: `j-${Date.now()}`,
      userId: activeUserId,
      worldId: activeWorldId,
      presetName: 'Reflection Log',
      focusMinutes: Math.max(1, mins),
      roundsCompleted: 1,
      peakElevation: w.peakElevation,
      metricUnit: w.metricUnit,
      note: note.trim() || 'Quiet focus climb logged.',
      completedAtMs: Date.now(),
    });
    setNote('');
  };

  return (
    <div className="drawer-backdrop" onClick={onClose}>
      <aside className="drawer-card drawer-wide" onClick={(e) => e.stopPropagation()} aria-label="Expedition Journal">
        <div className="drawer-header">
          <div className="drawer-title-group">
            <BookOpen size={18} style={{ color: accentColor }} />
            <h2>Expedition Logbook</h2>
          </div>
          <div className="drawer-header-actions">
            {entries.length > 0 && (
              <button type="button" className="ctrl-btn" onClick={() => exportJournalCsv(entries)}>
                <Download size={14} /> CSV
              </button>
            )}
            <button type="button" className="drawer-close" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="drawer-body">
          <div className="stats-kpi-grid">
            <div className="kpi-box">
              <Timer size={15} style={{ color: accentColor }} />
              <strong>{(stats.totalMinutes / 60).toFixed(1)}h</strong>
              <span>Focused</span>
            </div>
            <div className="kpi-box">
              <Flame size={15} style={{ color: accentColor }} />
              <strong>{stats.streak}d</strong>
              <span>Streak</span>
            </div>
            <div className="kpi-box">
              <Mountain size={15} style={{ color: accentColor }} />
              <strong>{stats.peak}</strong>
              <span>Peak Elev</span>
            </div>
            <div className="kpi-box">
              <BookOpen size={15} style={{ color: accentColor }} />
              <strong>{stats.totalRounds}</strong>
              <span>Legs Done</span>
            </div>
          </div>

          <div className="week-chart-card">
            <div className="field-label">Last 7 Days</div>
            <div className="week-bars">
              {stats.week.map((day, idx) => (
                <div key={idx} className="week-bar-col">
                  <div className="week-bar-track">
                    <div
                      className="week-bar-fill"
                      style={{
                        height: `${Math.max(day.minutes > 0 ? 8 : 2, (day.minutes / stats.maxWeek) * 100)}%`,
                        backgroundColor: day.minutes > 0 ? accentColor : 'rgba(255,255,255,0.08)',
                      }}
                      title={`${day.minutes} min`}
                    />
                  </div>
                  <span className="muted-tiny">{day.label}</span>
                </div>
              ))}
            </div>
          </div>

          <form onSubmit={handleLogManual} className="journal-add-form">
            <div className="field-label">Add Summit Reflection</div>
            <div className="inline-add-form">
              <input
                type="text"
                placeholder="What clicked on this session?"
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
              <input
                type="number"
                className="mins-input"
                min={5}
                max={300}
                value={mins}
                onChange={(e) => setMins(Number(e.target.value) || 50)}
                title="Focus minutes"
              />
              <button type="submit" style={{ backgroundColor: accentColor, color: '#11141b' }} aria-label="Log entry">
                <Plus size={15} />
              </button>
            </div>
          </form>

          <div className="journal-list">
            {entries.length === 0 ? (
              <p className="muted-empty">Complete an expedition (or log a note above) to fill your logbook.</p>
            ) : (
              entries.map((e) => (
                <div key={e.id} className="journal-row">
                  <div className="journal-row-top">
                    <strong>{WORLDS[e.worldId]?.name || e.worldId}</strong>
                    <span className="muted-tiny">
                      {new Date(e.completedAtMs).toLocaleDateString()} · {e.focusMinutes}m · {e.peakElevation}{' '}
                      {e.metricUnit}
                    </span>
                  </div>
                  {e.note && <p className="journal-note">{e.note}</p>}
                </div>
              ))
            )}
          </div>
        </div>
      </aside>
    </div>
  );
};
