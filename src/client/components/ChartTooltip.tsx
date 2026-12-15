import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { HelpCircle } from 'lucide-react';

export function ChartTooltip({
  title,
  text,
}: {
  title: string;
  text: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="relative inline-block">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((v) => !v);
        }}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        aria-label={`Help for ${title}`}
        className="w-5 h-5 rounded-full bg-amber-400/20 border border-amber-300/50 text-amber-200 hover:bg-amber-400 hover:text-emerald-950 flex items-center justify-center transition"
      >
        <HelpCircle size={12} />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 4, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 4, scale: 0.96 }}
            transition={{ duration: 0.14 }}
            className="absolute right-0 top-6 z-50 w-60 rounded-xl bg-[#04120c] border-2 border-amber-300/70 p-2.5 shadow-2xl text-left pointer-events-none"
          >
            <div className="font-display text-[11px] text-amber-300 mb-1">
              {title}
            </div>
            <p className="text-[11px] leading-snug text-emerald-100/90 font-normal">
              {text}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
