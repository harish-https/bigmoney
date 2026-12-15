import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import type {
  AssetCardDefinition,
  BizNewsCardDefinition,
  Industry,
} from '../../shared/types';
import { Card } from './Card';
import { IndustryIcon } from './RetroArt';

export function DeckPileView({
  label,
  count,
  variant,
  topCard,
  shaking = false,
  reshuffling = false,
  onInspectTop,
}: {
  label: string;
  count: number;
  variant: 'gold-deck' | 'gold-discard' | 'biz-deck' | 'biz-discard';
  topCard?: AssetCardDefinition | BizNewsCardDefinition | null;
  shaking?: boolean;
  reshuffling?: boolean;
  onInspectTop?: () => void;
}) {
  const isFaceDown = variant === 'gold-deck' || variant === 'biz-deck';

  if (count === 0) {
    return (
      <div className="w-24 sm:w-28 h-32 sm:h-36 rounded-xl border-2 border-dashed border-amber-400/35 bg-black/30 flex flex-col items-center justify-center p-2 text-center select-none">
        <span className="text-[9px] font-black uppercase tracking-wider text-amber-200/55 mb-1">
          {label}
        </span>
        <span className="text-[10px] text-amber-200/45 font-semibold">
          EMPTY
        </span>
      </div>
    );
  }

  if (isFaceDown) {
    return (
      <motion.div
        animate={
          reshuffling
            ? { y: [-12, 0], rotateY: [0, 180, 360], scale: [1, 1.08, 1] }
            : { y: 0, rotateY: 0, scale: 1 }
        }
        transition={{ duration: 0.7 }}
        className="flex flex-col items-center gap-1"
      >
        <Card
          variant="back"
          backType={variant === 'biz-deck' ? 'bizNews' : 'gold'}
          size="sm"
          countLabel={`${count} left`}
          shaking={shaking}
          onClick={onInspectTop}
        />
      </motion.div>
    );
  }

  if (topCard && 'title' in topCard) {
    return (
      <div className="flex flex-col items-center gap-1">
        <Card
          variant="bizNews"
          card={topCard}
          size="sm"
          onClick={onInspectTop}
        />
        <span className="text-[10px] font-bold text-amber-200/80">
          {label} ({count})
        </span>
      </div>
    );
  }

  if (topCard) {
    return (
      <div className="flex flex-col items-center gap-1">
        <Card variant="asset" card={topCard} size="sm" onClick={onInspectTop} />
        <span className="text-[10px] font-bold text-amber-200/80">
          {label} ({count})
        </span>
      </div>
    );
  }

  return null;
}

export function CardZoomModal({
  card,
  onClose,
}: {
  card: AssetCardDefinition | null;
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {card && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.85, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.85, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="flex flex-col items-center gap-3 max-w-sm"
          >
            <Card variant="asset" card={card} size="lg" />
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2 rounded-xl btn-gloss-gold font-display text-xs"
            >
              CLOSE
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function BizNewsModal({
  card,
  resolvedIndustry,
  summaryLines,
  onClose,
}: {
  card: BizNewsCardDefinition | null;
  resolvedIndustry: Industry | null;
  summaryLines: string[];
  onClose: () => void;
}) {
  return (
    <AnimatePresence>
      {card && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.5, rotateY: 180 }}
            animate={{ scale: 1, rotateY: 0 }}
            exit={{ scale: 0.85, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 240, damping: 20 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm flex flex-col items-center gap-3"
          >
            <Card variant="bizNews" card={card} size="lg" />

            {resolvedIndustry && (
              <div className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-zinc-950 border border-amber-400/50 text-amber-300 text-xs font-bold">
                <span>Rolled Industry:</span>
                <IndustryIcon face={resolvedIndustry} size={18} />
                <span>{resolvedIndustry}</span>
              </div>
            )}

            {summaryLines.length > 0 && (
              <div className="w-full space-y-1 text-xs bg-red-950/90 border border-red-400/60 rounded-xl p-3 text-red-100">
                {summaryLines.map((line, i) => (
                  <div key={i} className="font-semibold">
                    • {line}
                  </div>
                ))}
              </div>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-full py-3 rounded-xl btn-gloss-gold font-display text-sm tracking-wider"
            >
              CONTINUE TURN
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
