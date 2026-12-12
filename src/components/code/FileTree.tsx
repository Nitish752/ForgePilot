import { useState } from 'react';
import { ChevronDown, ChevronRight, FileCode2, Folder } from 'lucide-react';
import type { RepositoryTreeNode } from '../../../shared/types/domain.ts';

interface FileTreeProps {
  nodes: RepositoryTreeNode[];
  selectedPath: string | null;
  onSelectFile: (path: string) => void;
}

function TreeBranch({
  node,
  depth,
  selectedPath,
  onSelectFile,
}: {
  node: RepositoryTreeNode;
  depth: number;
  selectedPath: string | null;
  onSelectFile: (path: string) => void;
}) {
  const [expanded, setExpanded] = useState(depth < 2);

  if (node.type === 'dir') {
    return (
      <div>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((prev) => !prev)}
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
          className="w-full flex items-center gap-1.5 py-1.5 pr-2 text-left text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 rounded-md"
        >
          {expanded ? (
            <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          )}
          <Folder className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
          <span className="font-medium truncate">{node.name}</span>
        </button>
        {expanded && node.children ? (
          <div>
            {node.children.map((child) => (
              <TreeBranch
                key={child.path}
                node={child}
                depth={depth + 1}
                selectedPath={selectedPath}
                onSelectFile={onSelectFile}
              />
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  const active = selectedPath === node.path;
  return (
    <button
      type="button"
      onClick={() => onSelectFile(node.path)}
      style={{ paddingLeft: `${depth * 14 + 22}px` }}
      className={`w-full flex items-center justify-between gap-2 py-1.5 pr-2 text-left text-xs rounded-md transition-colors ${
        active
          ? 'bg-sky-500/10 text-sky-700 dark:text-sky-300 font-medium'
          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70'
      }`}
    >
      <span className="flex items-center gap-1.5 min-w-0">
        <FileCode2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        <span className="font-mono truncate">{node.name}</span>
      </span>
      {node.sizeBytes !== undefined ? (
        <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
          {node.sizeBytes < 1024
            ? `${node.sizeBytes}B`
            : `${(node.sizeBytes / 1024).toFixed(1)}KB`}
        </span>
      ) : null}
    </button>
  );
}

export function FileTree({ nodes, selectedPath, onSelectFile }: FileTreeProps) {
  return (
    <div className="space-y-0.5">
      {nodes.map((node) => (
        <TreeBranch
          key={node.path}
          node={node}
          depth={0}
          selectedPath={selectedPath}
          onSelectFile={onSelectFile}
        />
      ))}
    </div>
  );
}
