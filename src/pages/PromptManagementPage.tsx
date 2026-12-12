import { useCallback, useEffect, useState } from 'react';
import { GitCommitHorizontal } from 'lucide-react';
import type { PromptTemplate } from '../../shared/types/domain.ts';
import { apiClient, ApiClientError } from '../api/client.ts';
import {
  Button,
  EmptyState,
  ErrorBanner,
  formatShortDate,
  Modal,
  PageHeader,
  SkeletonRows,
  Surface,
} from '../components/ui/Primitives.tsx';
import { useAppData } from '../context/AppDataContext.tsx';

export function PromptManagementPage() {
  const { activeWorkspaceId } = useAppData();
  const [templates, setTemplates] = useState<PromptTemplate[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [version, setVersion] = useState('v1.1');
  const [changelog, setChangelog] = useState('');
  const [systemPrompt, setSystemPrompt] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!activeWorkspaceId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const list = await apiClient.listPrompts(activeWorkspaceId);
      setTemplates(list);
      setSelectedId((prev) =>
        list.some((t) => t.id === prev) ? prev : (list[0]?.id ?? ''),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load prompt registry.');
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  const activeTemplate = templates.find((t) => t.id === selectedId) ?? null;

  const openPublishModal = () => {
    if (!activeTemplate) return;
    const latest = activeTemplate.versions[activeTemplate.versions.length - 1];
    setVersion(`v1.${activeTemplate.versions.length}`);
    setSystemPrompt(latest?.systemPrompt ?? '');
    setChangelog('');
    setFormError(null);
    setModalOpen(true);
  };

  const handlePublishVersion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTemplate) return;
    setSaving(true);
    setFormError(null);
    try {
      await apiClient.addPromptVersion(activeTemplate.id, {
        version: version.trim(),
        systemPrompt: systemPrompt.trim(),
        changelog: changelog.trim(),
      });
      setModalOpen(false);
      await load();
    } catch (err) {
      setFormError(
        err instanceof ApiClientError ? err.message : 'Failed to publish prompt version.',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Prompt Registry &amp; Immutable Versioning"
        description="Manage system prompt templates for all 8 specialized agents. Every version is immutable once published so evaluation runs remain reproducible."
        actions={
          activeTemplate ? (
            <Button size="sm" onClick={openPublishModal}>
              <GitCommitHorizontal className="w-3.5 h-3.5" />
              Publish New Version
            </Button>
          ) : null
        }
      />

      {error ? <ErrorBanner message={error} onRetry={load} /> : null}

      {loading ? (
        <Surface>
          <SkeletonRows rows={5} />
        </Surface>
      ) : templates.length === 0 ? (
        <Surface>
          <EmptyState
            title="No prompt templates registered"
            description="Reset demo data or create a prompt template via the API."
          />
        </Surface>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <Surface className="lg:col-span-4 divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
            {templates.map((tpl) => {
              const active = tpl.id === selectedId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedId(tpl.id)}
                  className={`w-full text-left px-4 py-3.5 transition-colors ${
                    active
                      ? 'bg-sky-500/10 text-sky-900 dark:text-sky-200'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-900/60 text-slate-800 dark:text-slate-200'
                  }`}
                >
                  <div className="text-xs font-semibold">{tpl.name}</div>
                  <div className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                    {tpl.agentId} · {tpl.versions.length} version(s)
                  </div>
                </button>
              );
            })}
          </Surface>

          <div className="lg:col-span-8 space-y-4">
            {activeTemplate ? (
              <>
                <Surface className="p-5 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                      {activeTemplate.name}
                    </h2>
                    <span className="font-mono text-sky-700 dark:text-sky-400">
                      Active: {activeTemplate.activeVersionId}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300">
                    {activeTemplate.description}
                  </p>
                  <div className="font-mono text-[11px] text-slate-500">
                    Agent: {activeTemplate.agentId} · Tags: {activeTemplate.tags.join(', ')}
                  </div>
                </Surface>

                <Surface className="divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
                  <div className="px-5 py-3.5 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Immutable Version History ({activeTemplate.versions.length})
                  </div>
                  {[...activeTemplate.versions].reverse().map((v) => (
                    <div key={v.id} className="p-5 space-y-2.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {v.version} ({v.id})
                          {v.id === activeTemplate.activeVersionId ? ' · Active' : ''}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500">
                          {v.createdBy} · {formatShortDate(v.createdAt)}
                        </span>
                      </div>
                      <div className="text-slate-600 dark:text-slate-400">
                        Changelog: {v.changelog}
                      </div>
                      <pre className="p-3 rounded-lg bg-slate-50 dark:bg-[#0B0F17] border border-slate-200 dark:border-slate-800 font-mono text-[11px] text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
                        {v.systemPrompt}
                      </pre>
                    </div>
                  ))}
                </Surface>
              </>
            ) : null}
          </div>
        </div>
      )}

      <Modal
        open={modalOpen}
        title={`Publish New Prompt Version · ${activeTemplate?.name ?? ''}`}
        description="Creates an immutable version record without mutating prior prompt versions."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handlePublishVersion} className="space-y-4 text-xs">
          {formError ? <ErrorBanner message={formError} /> : null}
          <div className="space-y-1">
            <label className="font-medium text-slate-700 dark:text-slate-300">
              Version Tag
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={version}
              onChange={(e) => setVersion(e.target.value)}
              className="w-full h-9 px-3 rounded-lg font-mono bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
            />
          </div>
          <div className="space-y-1">
            <label className="font-medium text-slate-700 dark:text-slate-300">Changelog</label>
            <input
              type="text"
              required
              minLength={3}
              value={changelog}
              onChange={(e) => setChangelog(e.target.value)}
              placeholder="Explain what changed in this prompt revision"
              className="w-full h-9 px-3 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
            />
          </div>
          <div className="space-y-1">
            <label className="font-medium text-slate-700 dark:text-slate-300">
              System Prompt
            </label>
            <textarea
              required
              minLength={10}
              rows={7}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              className="w-full p-3 rounded-lg font-mono text-xs bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="ghost" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Publishing...' : 'Publish Version'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
