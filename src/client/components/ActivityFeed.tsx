import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronLeft, ChevronRight, History, Sparkles, X } from 'lucide-react';
import type { TransactionLogEntry } from '../../shared/types';

export function ActivityFeedPanel({
  logs,
  collapsed,
  onToggleCollapse,
  onReplayEntry,
  mobileOpen,
  onCloseMobile,
}: {
  logs: TransactionLogEntry[];
  collapsed: boolean;
  onToggleCollapse: () => void;
  onReplayEntry: (entry: TransactionLogEntry) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}) {
  const ordered = [...logs].reverse();

  const renderList = () => (
    <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
      {ordered.length === 0 ? (
        <div className="rounded-xl bg-[#04110b] border border-emerald-800/40 p-3 text-xs text-emerald-200/60 text-center">
          No activity yet — game events will slide in here.
        </div>
      ) : (
        <AnimatePresence initial={false}>
          {ordered.map((log) => (
            <motion.button
              key={log.id}
              type="button"
              initial={{ opacity: 0, x: 18 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              transition={{ type: 'spring', stiffness: 320, damping: 26 }}
              onClick={() => onReplayEntry(log)}
              className="w-full text-left p-2 rounded-xl bg-[#04110b]/90 hover:bg-emerald-950 border border-emerald-800/50 hover:border-amber-400/60 transition group"
              title="Tap to replay highlight"
            >
              <div className="flex items-center justify-between text-[10px] font-bold text-amber-300/80 mb-0.5">
                <span>
                  #{log.seq} · {log.type.replace(/_/g, ' ')}
                </span>
                <Sparkles
                  size={11}
                  className="opacity-0 group-hover:opacity-100 text-amber-300 transition"
                />
              </div>
              <div className="text-xs text-emerald-50 leading-snug">
                {log.note}
              </div>
            </motion.button>
          ))}
        </AnimatePresence>
      )}
    </div>
  );

  return (
    <>
      {/* Slim Collapsible Desktop Side Feed */}
      <aside
        className={`hidden xl:flex flex-col shrink-0 transition-all duration-200 rounded-2xl bg-[#061810]/95 gold-border overflow-hidden ${
          collapsed ? 'w-12' : 'w-72'
        }`}
      >
        <div className="p-2.5 border-b border-amber-400/25 flex items-center justify-between">
          {!collapsed && (
            <div className="flex items-center gap-1.5">
              <History size={15} className="text-amber-300" />
              <span className="font-display text-xs text-amber-300">
                ACTIVITY FEED
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand activity feed' : 'Collapse activity feed'}
            className="p-1.5 rounded-lg bg-emerald-950 text-amber-200 hover:bg-emerald-900 mx-auto"
          >
            {collapsed ? <ChevronLeft size={15} /> : <ChevronRight size={15} />}
          </button>
        </div>

        {!collapsed && (
          <div className="p-2.5 flex-1 flex flex-col min-h-0 max-h-[68vh]">
            <p className="text-[10px] text-emerald-200/60 mb-2">
              Tap any line to replay its board highlight.
            </p>
            {renderList()}
          </div>
        )}
      </aside>

      {/* Mobile / Tablet Slide-Over Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onCloseMobile}
            className="fixed inset-0 z-50 bg-black/70 flex justify-end xl:hidden"
          >
            <motion.div
              initial={{ x: 320 }}
              animate={{ x: 0 }}
              exit={{ x: 320 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm h-full bg-[#061810] border-l-2 border-amber-400/50 p-4 flex flex-col"
            >
              <div className="flex items-center justify-between pb-3 border-b border-amber-400/25 mb-2">
                <h3 className="font-display text-sm text-amber-300 flex items-center gap-2">
                  <History size={15} /> ACTIVITY FEED
                </h3>
                <button
                  type="button"
                  onClick={onCloseMobile}
                  className="p-1.5 rounded-lg bg-emerald-950 text-amber-200"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="text-[11px] text-emerald-200/65 mb-2">
                Tap any event to highlight it on the board.
              </p>
              {renderList()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
