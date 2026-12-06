import React, { useState } from 'react';
import { BookOpen, ChevronDown, ChevronUp } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface DidacticPanelProps {
  title: string;
  concept: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

export const DidacticPanel: React.FC<DidacticPanelProps> = ({
  title,
  concept,
  defaultOpen = true,
  children,
}) => {
  const { didacticMode } = useStore();
  const [isOpen, setIsOpen] = useState(defaultOpen);

  if (!didacticMode) return null;

  return (
    <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 shadow-sm overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-indigo-100/60 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-600 text-white">
            <BookOpen className="w-4 h-4" />
          </span>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                Modo Didático · {concept}
              </span>
            </div>
            <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          </div>
        </div>
        {isOpen ? (
          <ChevronUp className="w-4 h-4 text-indigo-700" />
        ) : (
          <ChevronDown className="w-4 h-4 text-indigo-700" />
        )}
      </button>

      {isOpen && (
        <div className="px-4 pb-4 pt-2 border-t border-indigo-200/80 text-sm text-slate-800 space-y-3">
          {children}
        </div>
      )}
    </div>
  );
};
