import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Plus, RefreshCw, Search, Trash2, Pencil, X } from 'lucide-react';
import { toast } from 'sonner';
import api from '../../api';
import { getApiErrorMessage } from '../../api/axiosClient';
import type {
  AdminAiPrompt,
  AdminAiPromptRequest,
  AdminAiRoutingRule,
  AdminAiRoutingRuleRequest,
  AdminAiTemplate,
  AdminAiTemplateRequest,
  AdminConfigId,
  AdminPromptScope,
} from '../../api/adminApi';

type ConfigTab = 'prompts' | 'templates' | 'routing-rules';
type ConfigRecord = AdminAiPrompt | AdminAiTemplate | AdminAiRoutingRule;

interface ConfigForm {
  uniqueKey: string;
  assistantCode: string;
  topicCode: string;
  groupCode: string;
  scope: AdminPromptScope;
  promptText: string;
  priority: string;
  templateCode: string;
  templateJson: string;
  titleKeywords: string;
  requiredKeywords: string;
  excludedKeywords: string;
  active: boolean;
}

const EMPTY_FORM: ConfigForm = {
  uniqueKey: '',
  assistantCode: '',
  topicCode: '',
  groupCode: '',
  scope: 'TOPIC',
  promptText: '',
  priority: '100',
  templateCode: '',
  templateJson: '',
  titleKeywords: '',
  requiredKeywords: '',
  excludedKeywords: '',
  active: true,
};

const TAB_LABELS: Record<ConfigTab, string> = {
  prompts: 'Prompts',
  templates: 'Templates',
  'routing-rules': 'Routing rules',
};

function unwrapResponse<T>(response: unknown): T {
  if (
    response &&
    typeof response === 'object' &&
    'data' in response
  ) {
    return (response as { data: T }).data;
  }

  return response as T;
}

function toKeywordList(value: string): string[] {
  return value
    .split(/[\n,]/)
    .map(item => item.trim())
    .filter(Boolean);
}

function fromKeywordList(value: string[] | null | undefined): string {
  return value?.join('\n') ?? '';
}

function recordLabel(tab: ConfigTab, record: ConfigRecord): string {
  if (tab === 'prompts') {
    return (record as AdminAiPrompt).uniqueKey;
  }
  if (tab === 'templates') {
    return (record as AdminAiTemplate).templateCode;
  }
  const rule = record as AdminAiRoutingRule;
  return `${rule.assistantCode} · ${rule.topicCode} · ${rule.templateCode}`;
}

export function AiConfigManagement() {
  const [activeTab, setActiveTab] = useState<ConfigTab>('prompts');
  const [prompts, setPrompts] = useState<AdminAiPrompt[]>([]);
  const [templates, setTemplates] = useState<AdminAiTemplate[]>([]);
  const [routingRules, setRoutingRules] = useState<AdminAiRoutingRule[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isLoadingRecord, setIsLoadingRecord] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<AdminConfigId | null>(null);
  const [form, setForm] = useState<ConfigForm>(EMPTY_FORM);

  const records = useMemo<ConfigRecord[]>(() => {
    if (activeTab === 'prompts') return prompts;
    if (activeTab === 'templates') return templates;
    return routingRules;
  }, [activeTab, prompts, templates, routingRules]);



  const normalizeSearch = (value: string) =>
  value.toLocaleLowerCase('vi').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();

const filteredRecords = useMemo(() => {
  const query = normalizeSearchText(search);
  if (!query) return records;

  return records.filter(record =>
  normalizeSearchText(recordLabel(activeTab, record)).includes(query)
);
}, [activeTab, records, search]);

function normalizeSearchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .replace(/[#_-]+/g, ' ')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

  const loadRecords = async () => {
    setIsLoading(true);
    setError('');

    try {
      const response =
        activeTab === 'prompts'
          ? await api.adminApi.getAiPrompts()
          : activeTab === 'templates'
            ? await api.adminApi.getAiTemplates()
            : await api.adminApi.getAiRoutingRules();
      const result = unwrapResponse<unknown>(response);

      if (!Array.isArray(result)) {
        throw new Error('API không trả về danh sách cấu hình hợp lệ.');
      }

      if (activeTab === 'prompts') {
        setPrompts(result as AdminAiPrompt[]);
      } else if (activeTab === 'templates') {
        setTemplates(result as AdminAiTemplate[]);
      } else {
        setRoutingRules(result as AdminAiRoutingRule[]);
      }
    } catch (loadError: unknown) {
      console.error(`[Admin AI Config] Failed to load ${activeTab}:`, loadError);
      setError(
        getApiErrorMessage(loadError, `Không thể tải danh sách ${TAB_LABELS[activeTab]}.`)
      );
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    setSearch('');
    void loadRecords();
  }, [activeTab]);

  const startCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setError('');
    setIsDialogOpen(true);
  };

  const setFormFromRecord = (record: ConfigRecord) => {
    if (activeTab === 'prompts') {
      const prompt = record as AdminAiPrompt;
      setForm({
        ...EMPTY_FORM,
        uniqueKey: prompt.uniqueKey ?? '',
        assistantCode: prompt.assistantCode ?? '',
        topicCode: prompt.topicCode ?? '',
        groupCode: prompt.groupCode ?? '',
        scope: prompt.scope,
        promptText: prompt.promptText ?? '',
        priority: String(prompt.priority ?? 100),
        active: Boolean(prompt.active),
      });
    } else if (activeTab === 'templates') {
      const template = record as AdminAiTemplate;
      setForm({
        ...EMPTY_FORM,
        assistantCode: template.assistantCode ?? '',
        topicCode: template.topicCode ?? '',
        groupCode: template.groupCode ?? '',
        templateCode: template.templateCode ?? '',
        templateJson: template.templateJson ?? '',
        active: Boolean(template.active),
      });
    } else {
      const rule = record as AdminAiRoutingRule;
      setForm({
        ...EMPTY_FORM,
        assistantCode: rule.assistantCode ?? '',
        topicCode: rule.topicCode ?? '',
        templateCode: rule.templateCode ?? '',
        priority: String(rule.priority ?? 100),
        titleKeywords: fromKeywordList(rule.titleKeywords),
        requiredKeywords: fromKeywordList(rule.requiredKeywords),
        excludedKeywords: fromKeywordList(rule.excludedKeywords),
        active: Boolean(rule.active),
      });
    }
  };

  const startEdit = async (id: AdminConfigId) => {
    setIsLoadingRecord(true);
    setError('');

    try {
      const response =
        activeTab === 'prompts'
          ? await api.adminApi.getAiPrompt(id)
          : activeTab === 'templates'
            ? await api.adminApi.getAiTemplate(id)
            : await api.adminApi.getAiRoutingRule(id);
      const record = unwrapResponse<ConfigRecord | null>(response);

      if (!record || typeof record !== 'object') {
        throw new Error('Không tìm thấy cấu hình cần chỉnh sửa.');
      }

      setEditingId(id);
      setFormFromRecord(record);
      setIsDialogOpen(true);
    } catch (loadError: unknown) {
      console.error(`[Admin AI Config] Failed to load ${activeTab} record:`, loadError);
      toast.error(getApiErrorMessage(loadError, 'Không thể tải cấu hình để chỉnh sửa.'));
    } finally {
      setIsLoadingRecord(false);
    }
  };

  const saveRecord = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');

    if (!Number.isFinite(Number(form.priority))) {
      setError('Priority phải là một số hợp lệ.');
      return;
    }

    try {
      setIsSaving(true);

      if (activeTab === 'prompts') {
        const payload: AdminAiPromptRequest = {
          uniqueKey: form.uniqueKey.trim(),
          assistantCode: form.scope === 'ASSIST' ? form.assistantCode.trim() || null : null,
          topicCode: form.scope === 'TOPIC' ? form.topicCode.trim() || null : null,
          groupCode:
            form.scope === 'SPECIAL' ? null : form.groupCode.trim() || null,
          scope: form.scope,
          promptText: form.promptText,
          priority: Number(form.priority),
          active: form.active,
        };

        if (!payload.uniqueKey || !payload.promptText.trim()) {
          setError('Unique key và nội dung prompt là bắt buộc.');
          return;
        }

        if (
          (form.scope === 'ASSIST' && !payload.assistantCode) ||
          (form.scope === 'TOPIC' && !payload.topicCode)
        ) {
          setError('Hãy nhập mã trợ lý hoặc mã chủ đề phù hợp với scope.');
          return;
        }

        if (editingId === null) {
          await api.adminApi.createAiPrompt(payload);
        } else {
          await api.adminApi.updateAiPrompt(editingId, payload);
        }
      } else if (activeTab === 'templates') {
        const payload: AdminAiTemplateRequest = {
          assistantCode: form.assistantCode.trim(),
          topicCode: form.topicCode.trim(),
          groupCode: form.groupCode.trim(),
          templateCode: form.templateCode.trim(),
          templateJson: form.templateJson,
          active: form.active,
        };

        if (
          !payload.assistantCode ||
          !payload.topicCode ||
          !payload.groupCode ||
          !payload.templateCode ||
          !payload.templateJson.trim()
        ) {
          setError('Hãy điền đầy đủ các trường bắt buộc của template.');
          return;
        }

        try {
          JSON.parse(payload.templateJson);
        } catch {
          setError('Template JSON không hợp lệ.');
          return;
        }

        if (editingId === null) {
          await api.adminApi.createAiTemplate(payload);
        } else {
          await api.adminApi.updateAiTemplate(editingId, payload);
        }
      } else {
        const payload: AdminAiRoutingRuleRequest = {
          assistantCode: form.assistantCode.trim(),
          topicCode: form.topicCode.trim(),
          templateCode: form.templateCode.trim(),
          priority: Number(form.priority),
          titleKeywords: toKeywordList(form.titleKeywords),
          requiredKeywords: toKeywordList(form.requiredKeywords),
          excludedKeywords: toKeywordList(form.excludedKeywords),
          active: form.active,
        };

        if (!payload.assistantCode || !payload.topicCode || !payload.templateCode) {
          setError('Assistant code, topic code và template code là bắt buộc.');
          return;
        }

        if (editingId === null) {
          await api.adminApi.createAiRoutingRule(payload);
        } else {
          await api.adminApi.updateAiRoutingRule(editingId, payload);
        }
      }

      setIsDialogOpen(false);
      toast.success(editingId === null ? 'Đã tạo cấu hình.' : 'Đã cập nhật cấu hình.');
      await loadRecords();
    } catch (saveError: unknown) {
      console.error(`[Admin AI Config] Failed to save ${activeTab}:`, saveError);
      setError(getApiErrorMessage(saveError, 'Không thể lưu cấu hình. Vui lòng thử lại.'));
    } finally {
      setIsSaving(false);
    }
  };

  const deleteRecord = async (record: ConfigRecord) => {
    const id = record.id;
    if (!window.confirm(`Xóa cấu hình "${recordLabel(activeTab, record)}"?`)) return;

    try {
      if (activeTab === 'prompts') {
        await api.adminApi.deleteAiPrompt(id);
      } else if (activeTab === 'templates') {
        await api.adminApi.deleteAiTemplate(id);
      } else {
        await api.adminApi.deleteAiRoutingRule(id);
      }

      toast.success('Đã xóa cấu hình.');
      await loadRecords();
    } catch (deleteError: unknown) {
      console.error(`[Admin AI Config] Failed to delete ${activeTab}:`, deleteError);
      toast.error(getApiErrorMessage(deleteError, 'Không thể xóa cấu hình.'));
    }
  };

  const updateForm = <K extends keyof ConfigForm>(key: K, value: ConfigForm[K]) => {
    setForm(previous => ({ ...previous, [key]: value }));
  };

  const renderFormFields = () => {
    const inputClass =
      'w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/20';
    const labelClass = 'mb-1.5 block text-xs font-medium text-slate-300';

    if (activeTab === 'prompts') {
      return (
        <>
          <label className="block">
            <span className={labelClass}>Scope</span>
            <select
              value={form.scope}
              onChange={event => updateForm('scope', event.target.value as AdminPromptScope)}
              className={inputClass}
            >
              <option value="TOPIC">TOPIC</option>
              <option value="ASSIST">ASSIST</option>
              <option value="SPECIAL">SPECIAL</option>
            </select>
          </label>
          <label className="block">
            <span className={labelClass}>Unique key</span>
            <input
              required
              value={form.uniqueKey}
              onChange={event => updateForm('uniqueKey', event.target.value)}
              placeholder="TOPIC::QUY_CHE"
              className={inputClass}
            />
          </label>
          {form.scope === 'ASSIST' && (
            <label className="block">
              <span className={labelClass}>Assistant code</span>
              <input
                required
                value={form.assistantCode}
                onChange={event => updateForm('assistantCode', event.target.value)}
                placeholder="ASSIST_1"
                className={inputClass}
              />
            </label>
          )}
          {form.scope === 'TOPIC' && (
            <label className="block">
              <span className={labelClass}>Topic code</span>
              <input
                required
                value={form.topicCode}
                onChange={event => updateForm('topicCode', event.target.value)}
                placeholder="QUY_CHE"
                className={inputClass}
              />
            </label>
          )}
          {form.scope !== 'SPECIAL' && (
            <label className="block">
              <span className={labelClass}>Group code (không bắt buộc)</span>
              <input
                value={form.groupCode}
                onChange={event => updateForm('groupCode', event.target.value)}
                className={inputClass}
              />
            </label>
          )}
          <label className="block md:col-span-2">
            <span className={labelClass}>Prompt text</span>
            <textarea
              required
              rows={10}
              value={form.promptText}
              onChange={event => updateForm('promptText', event.target.value)}
              className={inputClass}
            />
          </label>
        </>
      );
    }

    if (activeTab === 'templates') {
      return (
        <>
          <label className="block">
            <span className={labelClass}>Assistant code</span>
            <input required value={form.assistantCode} onChange={event => updateForm('assistantCode', event.target.value)} className={inputClass} />
          </label>
          <label className="block">
            <span className={labelClass}>Topic code</span>
            <input required value={form.topicCode} onChange={event => updateForm('topicCode', event.target.value)} className={inputClass} />
          </label>
          <label className="block">
            <span className={labelClass}>Group code</span>
            <input required value={form.groupCode} onChange={event => updateForm('groupCode', event.target.value)} className={inputClass} />
          </label>
          <label className="block">
            <span className={labelClass}>Template code</span>
            <input required value={form.templateCode} onChange={event => updateForm('templateCode', event.target.value)} className={inputClass} />
          </label>
          <label className="block md:col-span-2">
            <span className={labelClass}>Template JSON</span>
            <textarea
              required
              rows={14}
              value={form.templateJson}
              onChange={event => updateForm('templateJson', event.target.value)}
              spellCheck={false}
              className={`${inputClass} font-mono`}
            />
          </label>
        </>
      );
    }

    return (
      <>
        <label className="block">
          <span className={labelClass}>Assistant code</span>
          <input required value={form.assistantCode} onChange={event => updateForm('assistantCode', event.target.value)} className={inputClass} />
        </label>
        <label className="block">
          <span className={labelClass}>Topic code</span>
          <input required value={form.topicCode} onChange={event => updateForm('topicCode', event.target.value)} className={inputClass} />
        </label>
        <label className="block">
          <span className={labelClass}>Template code</span>
          <input required value={form.templateCode} onChange={event => updateForm('templateCode', event.target.value)} className={inputClass} />
        </label>
        <label className="block">
          <span className={labelClass}>Priority</span>
          <input type="number" value={form.priority} onChange={event => updateForm('priority', event.target.value)} className={inputClass} />
        </label>
        <label className="block">
          <span className={labelClass}>Title keywords (mỗi dòng hoặc dấu phẩy)</span>
          <textarea rows={4} value={form.titleKeywords} onChange={event => updateForm('titleKeywords', event.target.value)} className={inputClass} />
        </label>
        <label className="block">
          <span className={labelClass}>Required keywords</span>
          <textarea rows={4} value={form.requiredKeywords} onChange={event => updateForm('requiredKeywords', event.target.value)} className={inputClass} />
        </label>
        <label className="block md:col-span-2">
          <span className={labelClass}>Excluded keywords</span>
          <textarea rows={4} value={form.excludedKeywords} onChange={event => updateForm('excludedKeywords', event.target.value)} className={inputClass} />
        </label>
      </>
    );
  };

  return (
    <section className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-slate-900">Cấu hình AI</h1>
        <p className="mt-1 text-sm text-slate-600">
          Quản lý prompt, template và quy tắc điều phối bằng cấu hình trên máy chủ.
        </p>
      </header>

      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2">
        {(Object.keys(TAB_LABELS) as ConfigTab[]).map(tab => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition ${
              activeTab === tab
                ? 'bg-slate-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {TAB_LABELS[tab]}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[220px] flex-1 sm:max-w-md">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={event => setSearch(event.target.value)}
              placeholder={`Tìm trong ${TAB_LABELS[activeTab].toLowerCase()}...`}
              className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-cyan-500"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => void loadRecords()}
              disabled={isLoading}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw size={15} className={isLoading ? 'animate-spin' : ''} />
              Tải lại
            </button>
            <button
              type="button"
              onClick={startCreate}
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-700 px-3 py-2 text-sm font-medium text-white hover:bg-cyan-800"
            >
              <Plus size={16} />
              Tạo mới
            </button>
          </div>
        </div>

        {error && !isDialogOpen && (
          <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="py-12 text-center text-sm text-slate-500">Đang tải cấu hình...</div>
        ) : filteredRecords.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500">
            {search ? 'Không tìm thấy kết quả phù hợp.' : `Chưa có ${TAB_LABELS[activeTab].toLowerCase()}.`}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {filteredRecords.map(record => (
              <article key={record.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="break-all font-semibold text-slate-900">
                      {recordLabel(activeTab, record)}
                    </h2>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${record.active ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>
                      {record.active ? 'Đang bật' : 'Đang tắt'}
                    </span>
                  </div>
                  <p className="mt-1 break-all text-xs text-slate-500">
                    ID: {record.id}
                    {'priority' in record ? ` · Priority: ${record.priority}` : ''}
                    {'scope' in record ? ` · Scope: ${record.scope}` : ''}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => void startEdit(record.id)}
                    disabled={isLoadingRecord}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Pencil size={14} />
                    Sửa
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteRecord(record)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50"
                  >
                    <Trash2 size={14} />
                    Xóa
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {isDialogOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-lg font-semibold text-white">
                  {editingId === null ? 'Tạo' : 'Chỉnh sửa'} {TAB_LABELS[activeTab]}
                </h2>
                <p className="mt-1 text-xs text-slate-400">
                  Dữ liệu sẽ được gửi đến API cấu hình Admin.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDialogOpen(false)}
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Đóng"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={event => void saveRecord(event)} className="min-h-0 overflow-y-auto">
              <div className="grid gap-4 p-5 md:grid-cols-2">
                {renderFormFields()}

                {activeTab !== 'prompts' && (
                  <label className="flex items-center gap-3 text-sm text-slate-200 md:col-span-2">
                    <input
                      type="checkbox"
                      checked={form.active}
                      onChange={event => updateForm('active', event.target.checked)}
                      className="h-4 w-4 accent-cyan-500"
                    />
                    Kích hoạt cấu hình
                  </label>
                )}

                {activeTab === 'prompts' && (
                  <>
                    <label className="block">
                      <span className="mb-1.5 block text-xs font-medium text-slate-300">Priority</span>
                      <input
                        type="number"
                        value={form.priority}
                        onChange={event => updateForm('priority', event.target.value)}
                        className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                      />
                    </label>
                    <label className="flex items-center gap-3 pt-5 text-sm text-slate-200">
                      <input
                        type="checkbox"
                        checked={form.active}
                        onChange={event => updateForm('active', event.target.checked)}
                        className="h-4 w-4 accent-cyan-500"
                      />
                      Kích hoạt prompt
                    </label>
                  </>
                )}

                {error && (
                  <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200 md:col-span-2">
                    {error}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-800 px-5 py-4">
                <button
                  type="button"
                  onClick={() => setIsDialogOpen(false)}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-sm text-slate-300 hover:bg-slate-800"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="rounded-xl bg-cyan-600 px-4 py-2 text-sm font-semibold text-white hover:bg-cyan-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {isSaving ? 'Đang lưu...' : 'Lưu cấu hình'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
