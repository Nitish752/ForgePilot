import { useState } from 'react';
import { PATCH_STATUS_LABELS } from '../../../shared/constants/navigation.ts';
import type { PatchFile, PatchStatus } from '../../../shared/types/domain.ts';

export function PatchStatusText({ status }: { status: PatchStatus }) {
  const styles: Record<PatchStatus, string> = {
    PROPOSED: 'text-sky-700 dark:text-sky-400',
    APPLIED: 'text-indigo-700 dark:text-indigo-400',
    DEMO_SIMULATED_PASS: 'text-amber-700 dark:text-amber-400',
    VERIFIED: 'text-emerald-700 dark:text-emerald-400',
    REJECTED: 'text-red-700 dark:text-red-400',
    VERIFICATION_FAILED: 'text-red-700 dark:text-red-400',
  };
  return (
    <span className={`font-medium ${styles[status]}`}>
      {PATCH_STATUS_LABELS[status] ?? status}
    </span>
  );
}

interface DiffViewerProps {
  file: PatchFile;
  initialMode?: 'unified' | 'split';
}

export function DiffViewer({ file, initialMode = 'unified' }: DiffViewerProps) {
  const [mode, setMode] = useState<'unified' | 'split'>(initialMode);

  const unifiedLines = file.unifiedDiff.split('\n');
  const beforeLines = file.beforeContent.split('\n');
  const afterLines = file.afterContent.split('\n');
  const maxSplitLines = Math.max(beforeLines.length, afterLines.length);

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D131F] overflow-hidden">
      <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-50 dark:bg-[#111827]">
        <div className="flex items-center gap-3 text-xs min-w-0">
          <span className="font-mono font-medium text-slate-900 dark:text-slate-100 truncate">
            {file.relativePath}
          </span>
          <span className="text-slate-400">·</span>
          <span className="text-slate-600 dark:text-slate-400">{file.operation}</span>
          <span className="text-slate-400">·</span>
          <span className="font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
            +{file.additions}
          </span>
          <span className="font-mono tabular-nums text-red-700 dark:text-red-400">
            -{file.deletions}
          </span>
        </div>

        <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden text-xs">
          <button
            type="button"
            onClick={() => setMode('unified')}
            className={`px-2.5 py-1 transition-colors ${
              mode === 'unified'
                ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950 font-medium'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Unified
          </button>
          <button
            type="button"
            onClick={() => setMode('split')}
            className={`px-2.5 py-1 transition-colors ${
              mode === 'split'
                ? 'bg-sky-600 text-white dark:bg-sky-500 dark:text-slate-950 font-medium'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            Side-by-Side
          </button>
        </div>
      </div>

      {mode === 'unified' ? (
        <div className="overflow-x-auto font-mono text-xs leading-5">
          {unifiedLines.map((line, idx) => {
            const isAdd = line.startsWith('+') && !line.startsWith('+++');
            const isDel = line.startsWith('-') && !line.startsWith('---');
            const isHeader =
              line.startsWith('@@') || line.startsWith('---') || line.startsWith('+++');
            const rowClass = isAdd
              ? 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
              : isDel
                ? 'bg-red-500/10 text-red-900 dark:text-red-200'
                : isHeader
                  ? 'bg-slate-100 dark:bg-slate-900 text-sky-700 dark:text-sky-400'
                  : 'text-slate-800 dark:text-slate-300';
            return (
              <div key={idx} className={`flex px-3 py-0.5 ${rowClass}`}>
                <span className="w-10 shrink-0 select-none text-right pr-3 text-slate-400 dark:text-slate-600 tabular-nums">
                  {idx + 1}
                </span>
                <pre className="whitespace-pre flex-1">{line}</pre>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800 font-mono text-xs leading-5 overflow-x-auto">
          <div>
            <div className="px-3 py-1.5 text-[11px] font-sans font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
              Before
            </div>
            {Array.from({ length: maxSplitLines }).map((_, idx) => {
              const left = beforeLines[idx];
              const right = afterLines[idx];
              const changed = left !== right && left !== undefined;
              return (
                <div
                  key={idx}
                  className={`flex px-3 py-0.5 ${
                    changed
                      ? 'bg-red-500/10 text-red-900 dark:text-red-200'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="w-8 shrink-0 select-none text-right pr-3 text-slate-400 dark:text-slate-600 tabular-nums">
                    {left !== undefined ? idx + 1 : ''}
                  </span>
                  <pre className="whitespace-pre-wrap break-all flex-1">{left ?? ''}</pre>
                </div>
              );
            })}
          </div>
          <div>
            <div className="px-3 py-1.5 text-[11px] font-sans font-medium text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-200 dark:border-slate-800">
              After
            </div>
            {Array.from({ length: maxSplitLines }).map((_, idx) => {
              const left = beforeLines[idx];
              const right = afterLines[idx];
              const changed = left !== right && right !== undefined;
              return (
                <div
                  key={idx}
                  className={`flex px-3 py-0.5 ${
                    changed
                      ? 'bg-emerald-500/10 text-emerald-900 dark:text-emerald-200'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="w-8 shrink-0 select-none text-right pr-3 text-slate-400 dark:text-slate-600 tabular-nums">
                    {right !== undefined ? idx + 1 : ''}
                  </span>
                  <pre className="whitespace-pre-wrap break-all flex-1">{right ?? ''}</pre>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
