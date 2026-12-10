import React, { useEffect, useState } from 'react';
import { Download, RotateCcw, Save, Trash2 } from 'lucide-react';
import { useResqSwarm } from '../context/ResqSwarmContext';
import { ConfirmDialog } from '../components/ui/CommonUI';

export function SettingsPage() {
  const { state, updateSettings, resetDemoData, clearActivityLog, pushToast } = useResqSwarm();

  const [officerName, setOfficerName] = useState(state.settings.officerName);
  const [officerRole, setOfficerRole] = useState(state.settings.officerRole);
  const [commandDesk, setCommandDesk] = useState(state.settings.commandDesk);
  const [stepDelay, setStepDelay] = useState(String(state.settings.simulationStepDelayMs));

  const [serverHealth, setServerHealth] = useState<{
    checked: boolean;
    geminiConfigured: boolean;
    ok: boolean;
  }>({ checked: false, geminiConfigured: false, ok: false });

  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [confirmClearLogOpen, setConfirmClearLogOpen] = useState(false);

  useEffect(() => {
    setOfficerName(state.settings.officerName);
    setOfficerRole(state.settings.officerRole);
    setCommandDesk(state.settings.commandDesk);
    setStepDelay(String(state.settings.simulationStepDelayMs));
  }, [state.settings]);

  useEffect(() => {
    let mounted = true;
    fetch('/api/health')
      .then((res) => res.json())
      .then((data: { status?: string; geminiConfigured?: boolean }) => {
        if (!mounted) return;
        setServerHealth({
          checked: true,
          ok: data.status === 'ok',
          geminiConfigured: Boolean(data.geminiConfigured),
        });
      })
      .catch(() => {
        if (!mounted) return;
        setServerHealth({ checked: true, ok: false, geminiConfigured: false });
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!officerName.trim()) {
      pushToast({
        type: 'error',
        title: 'Please enter your name',
      });
      return;
    }

    updateSettings({
      officerName: officerName.trim(),
      officerRole: officerRole.trim() || 'Emergency Coordinator',
      commandDesk: commandDesk.trim() || 'RESQSWARM Control Room · Rajampet',
      simulationStepDelayMs: Number(stepDelay) || 650,
    });
    pushToast({
      type: 'success',
      title: 'Settings saved',
      description: 'Your changes are saved in this browser.',
    });
  };

  const handleExportSnapshot = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `resqswarm-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    pushToast({
      type: 'info',
      title: 'Backup downloaded',
      description: 'Saved a copy of all emergencies, supplies, vehicles, deliveries, and activities.',
    });
  };

  return (
    <div className="max-w-3xl space-y-6">
      {/* Your Profile & Test Speed */}
      <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            RESQSWARM Operator Profile &amp; Test Speed
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Emergency Response &amp; Relief Management System · Your choices stay saved in this browser.
          </p>
        </div>

        <form onSubmit={handleSaveProfile} className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Your Name
              </label>
              <input
                type="text"
                value={officerName}
                onChange={(e) => setOfficerName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Your Role</label>
              <input
                type="text"
                value={officerRole}
                onChange={(e) => setOfficerRole(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Office / Help Desk</label>
              <input
                type="text"
                value={commandDesk}
                onChange={(e) => setCommandDesk(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Step Speed in Response Test
              </label>
              <select
                value={stepDelay}
                onChange={(e) => setStepDelay(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
              >
                <option value="350">Fast (quick steps)</option>
                <option value="650">Normal (easy to follow)</option>
                <option value="1100">Slow (best for showing a group)</option>
              </select>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-md"
            >
              <Save className="w-3.5 h-3.5" />
              Save Settings
            </button>
          </div>
        </form>
      </section>

      {/* How the Response Helpers Work */}
      <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">How the Response Helpers Work</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            All five helpers work together in one check. If the online assistant is busy, the built-in backup planner takes over automatically.
          </p>
        </div>
        <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <span className="block text-slate-500">Helpers Included</span>
            <span className="block mt-1 font-medium text-slate-900">
              Emergency Checker, Supply Checker, Route Checker, Vehicle Manager, Main Coordinator
            </span>
          </div>
          <div>
            <span className="block text-slate-500">Current Planner Mode</span>
            <span className="block mt-1 font-medium text-slate-900">
              {!serverHealth.checked
                ? 'Checking connection…'
                : serverHealth.ok && serverHealth.geminiConfigured
                  ? 'Online Smart Assistant (with built-in backup)'
                  : 'Built-in Local Backup Planner'}
            </span>
          </div>
        </div>
      </section>

      {/* Sample Data & Backup */}
      <section className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">Sample Data & Backup</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Download a copy of your data, clear old activity notes, or bring back the starting Rajampet sample records.
          </p>
        </div>

        <div className="p-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportSnapshot}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Download Backup File
          </button>

          <button
            type="button"
            onClick={() => setConfirmClearLogOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear Recent Activities
          </button>

          <button
            type="button"
            onClick={() => setConfirmResetOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-md"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Sample Data
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={confirmResetOpen}
        onClose={() => setConfirmResetOpen(false)}
        onConfirm={resetDemoData}
        title="Reset Sample Data?"
        description="This will replace your current lists with the starting Rajampet sample emergencies, supplies, vehicles, deliveries, and activities."
        confirmLabel="Yes, Reset Data"
      />

      <ConfirmDialog
        open={confirmClearLogOpen}
        onClose={() => setConfirmClearLogOpen(false)}
        onConfirm={() => {
          clearActivityLog();
          pushToast({
            type: 'info',
            title: 'Recent Activities cleared',
          });
        }}
        title="Clear Recent Activities?"
        description="Remove all notes from the Recent Activities list? Your emergencies, supplies, vehicles, and deliveries will not be touched."
        confirmLabel="Yes, Clear List"
      />
    </div>
  );
}
