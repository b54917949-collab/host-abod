/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import type {
  BotInstance,
  BotPlatform,
  BotRuntime,
  BotTemplate,
  CreateBotInput,
  EdgeNode,
  EnvVar,
  ResourceSpec,
} from './types/hosting';
import { LandingView } from './components/LandingView';
import { DashboardView } from './components/DashboardView';
import { DeployBotModal } from './components/DeployBotModal';

export default function App() {
  const [view, setView] = useState<'landing' | 'dashboard'>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('autostart') === '1' ? 'dashboard' : 'landing';
  });

  const [bots, setBots] = useState<BotInstance[]>([]);
  const [nodes, setNodes] = useState<EdgeNode[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Deploy modal state
  const [deployOpen, setDeployOpen] = useState(false);
  const [modalInitialSpec, setModalInitialSpec] = useState<ResourceSpec | undefined>(
    undefined
  );
  const [modalPreset, setModalPreset] = useState<
    | {
        name: string;
        platform: BotPlatform;
        runtime: BotRuntime;
        entryCommand: string;
      }
    | undefined
  >(undefined);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((current) => (current === msg ? null : current));
    }, 3500);
  }, []);

  const fetchInitialData = useCallback(async () => {
    setLoading(true);
    setErrorBanner(null);
    try {
      const [botsRes, nodesRes] = await Promise.all([
        fetch('/api/bots'),
        fetch('/api/nodes'),
      ]);
      if (!botsRes.ok || !nodesRes.ok) {
        throw new Error('تعذر تحميل بيانات البوتات والعقد السحابية.');
      }
      const botsJson = await botsRes.json();
      const nodesJson = await nodesRes.json();
      setBots(botsJson.bots || []);
      setNodes(nodesJson.nodes || []);
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'حدث خطأ أثناء الاتصال بالخادم.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInitialData();
  }, [fetchInitialData]);

  const handleOpenDashboard = () => {
    setView('dashboard');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleBackHome = () => {
    setView('landing');
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleDeployWithSpec = (spec: ResourceSpec) => {
    setModalInitialSpec(spec);
    setModalPreset(undefined);
    setView('dashboard');
    setDeployOpen(true);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const handleOpenDeployModal = (tpl?: BotTemplate) => {
    if (tpl) {
      setModalInitialSpec(tpl.recommendedSpec);
      setModalPreset({
        name: tpl.title,
        platform: tpl.platform,
        runtime: tpl.runtime,
        entryCommand: tpl.entryCommand,
      });
    } else {
      setModalInitialSpec(undefined);
      setModalPreset(undefined);
    }
    setDeployOpen(true);
  };

  const handleCreateBot = async (input: CreateBotInput) => {
    const res = await fetch('/api/bots', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'تعذر إنشاء حاوية البوت.');
    }
    setBots((prev) => [data.bot, ...prev]);
    showToast(`تم نشر وتشغيل "${data.bot.name}" بنجاح`);
  };

  const handleBotAction = async (
    botId: string,
    action: 'start' | 'stop' | 'restart'
  ) => {
    const res = await fetch(`/api/bots/${botId}/action`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'تعذر تنفيذ الإجراء');
      return;
    }
    setBots((prev) => prev.map((b) => (b.id === botId ? data.bot : b)));
    const actionAr =
      action === 'start' ? 'تشغيل' : action === 'stop' ? 'إيقاف' : 'إعادة تشغيل';
    showToast(`تم ${actionAr} البوت "${data.bot.name}"`);
  };

  const handleSendCommand = async (botId: string, command: string) => {
    const res = await fetch(`/api/bots/${botId}/command`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ command }),
    });
    const data = await res.json();
    if (res.ok && data.bot) {
      setBots((prev) => prev.map((b) => (b.id === botId ? data.bot : b)));
    }
  };

  const handleSaveEnv = async (botId: string, envVars: EnvVar[]) => {
    const res = await fetch(`/api/bots/${botId}/env`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ envVars }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'تعذر حفظ متغيرات البيئة');
      return;
    }
    setBots((prev) => prev.map((b) => (b.id === botId ? data.bot : b)));
    showToast('تم حفظ ومزامنة متغيرات البيئة');
  };

  const handleDeleteBot = async (botId: string) => {
    const res = await fetch(`/api/bots/${botId}`, {
      method: 'DELETE',
    });
    if (!res.ok) {
      showToast('تعذر حذف البوت');
      return;
    }
    setBots((prev) => prev.filter((b) => b.id !== botId));
    showToast('تم حذف حاوية البوت نهائياً');
  };

  return (
    <>
      {errorBanner && (
        <div
          role="alert"
          className="flex items-center justify-between border-b border-red-500/30 bg-red-950/60 px-6 py-3 text-sm text-red-200"
        >
          <span>{errorBanner}</span>
          <button
            type="button"
            onClick={fetchInitialData}
            className="rounded border border-red-400/40 px-3 py-1 text-xs hover:bg-red-500/20 cursor-pointer"
          >
            إعادة المحاولة
          </button>
        </div>
      )}

      {view === 'landing' ? (
        <LandingView
          nodes={nodes}
          onOpenDashboard={handleOpenDashboard}
          onDeployWithSpec={handleDeployWithSpec}
        />
      ) : (
        <DashboardView
          bots={bots}
          nodes={nodes}
          loading={loading}
          onBackHome={handleBackHome}
          onOpenDeployModal={handleOpenDeployModal}
          onBotAction={handleBotAction}
          onSendCommand={handleSendCommand}
          onSaveEnv={handleSaveEnv}
          onDeleteBot={handleDeleteBot}
        />
      )}

      <DeployBotModal
        isOpen={deployOpen}
        onClose={() => setDeployOpen(false)}
        onSubmit={handleCreateBot}
        nodes={nodes}
        initialSpec={modalInitialSpec}
        initialPreset={modalPreset}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-5 left-5 z-50 flex items-center gap-3 rounded-lg border border-emerald-500/30 bg-[#12151C] px-4 py-3 text-sm text-emerald-200 shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="إغلاق الإشعار"
            className="text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </>
  );
}
