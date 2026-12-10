import React, { useMemo, useState } from 'react';
import { Activity, Play, Search } from 'lucide-react';
import { useResqSwarm } from '../context/ResqSwarmContext';
import type { ActivityType, AgentRoleName } from '../types/resqswarm';
import {
  ACTIVITY_TYPE_LABELS,
  ActivityStatusText,
  EmptyState,
  formatDateTime,
  getAgentLabel,
} from '../components/ui/CommonUI';

const AGENT_OPTIONS: (AgentRoleName | 'Operations Desk')[] = [
  'Emergency Monitoring Agent',
  'Supply Management Agent',
  'Route Planning Agent',
  'Fleet Coordination Agent',
  'Central Coordination Agent',
  'Operations Desk',
];

const ACTIVITY_TYPES: ActivityType[] = [
  'Monitoring',
  'Inventory',
  'Routing',
  'Fleet',
  'Coordination',
  'Dispatch',
];

export function ActivityLogPage() {
  const { state, setActivePage, openSimulationModal } = useResqSwarm();

  const [search, setSearch] = useState('');
  const [agentFilter, setAgentFilter] = useState<string>('All');
  const [typeFilter, setTypeFilter] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.activityLog.filter((entry) => {
      if (agentFilter !== 'All' && entry.agentName !== agentFilter) return false;
      if (typeFilter !== 'All' && entry.activityType !== typeFilter) return false;
      if (statusFilter !== 'All' && entry.status !== statusFilter) return false;
      const friendlyAgent = getAgentLabel(entry.agentName).toLowerCase();
      if (
        q &&
        !entry.action.toLowerCase().includes(q) &&
        !entry.result.toLowerCase().includes(q) &&
        !entry.referenceId.toLowerCase().includes(q) &&
        !entry.agentName.toLowerCase().includes(q) &&
        !friendlyAgent.includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.activityLog, search, agentFilter, typeFilter, statusFilter]);

  const handleReferenceClick = (refId: string) => {
    if (refId.startsWith('INC-')) setActivePage('incidents');
    else if (refId.startsWith('ORD-')) setActivePage('orders');
    else if (refId.startsWith('SUP-')) setActivePage('inventory');
    else if (refId.startsWith('VEH-')) setActivePage('fleet');
    else if (refId.startsWith('RTE-')) setActivePage('routes');
  };

  return (
    <div className="space-y-5">
      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-md p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search what happened, ID, or helper…"
              className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
            />
          </div>

          <select
            value={agentFilter}
            onChange={(e) => setAgentFilter(e.target.value)}
            aria-label="Filter by helper"
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-700"
          >
            <option value="All">All Helpers</option>
            {AGENT_OPTIONS.map((a) => (
              <option key={a} value={a}>
                {getAgentLabel(a)}
              </option>
            ))}
          </select>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter by activity type"
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-700"
          >
            <option value="All">All Activity Types</option>
            {ACTIVITY_TYPES.map((t) => (
              <option key={t} value={t}>
                {ACTIVITY_TYPE_LABELS[t]}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by result"
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-700"
          >
            <option value="All">All Results</option>
            <option value="Success">Done</option>
            <option value="Warning">Attention</option>
            <option value="Error">Problem</option>
          </select>
        </div>

        <button
          type="button"
          onClick={() => openSimulationModal(null)}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-700 rounded-md transition-colors whitespace-nowrap shrink-0"
        >
          <Play className="w-3.5 h-3.5" />
          Test Emergency Response
        </button>
      </div>

      {/* Activity List Table */}
      <div className="bg-white border border-slate-200 rounded-md overflow-hidden">
        <div className="px-5 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between text-xs text-slate-600">
          <span>
            Showing <strong className="font-mono text-slate-900 tabular-nums">{filteredLogs.length}</strong> of{' '}
            <strong className="font-mono text-slate-900 tabular-nums">{state.activityLog.length}</strong> activities
          </span>
          {(agentFilter !== 'All' || typeFilter !== 'All' || statusFilter !== 'All' || search) && (
            <button
              type="button"
              onClick={() => {
                setAgentFilter('All');
                setTypeFilter('All');
                setStatusFilter('All');
                setSearch('');
              }}
              className="text-xs font-medium text-slate-700 hover:text-slate-900"
            >
              Show everything
            </button>
          )}
        </div>

        {filteredLogs.length === 0 ? (
          <EmptyState
            icon={Activity}
            title="No activities to show"
            description="Run a response test or send a supply delivery to see every step recorded here."
            actionLabel="Test Emergency Response"
            onAction={() => openSimulationModal(null)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-[11px] font-semibold text-slate-500">
                  <th className="py-2.5 px-4">Time</th>
                  <th className="py-2.5 px-4">Who Did It</th>
                  <th className="py-2.5 px-4">What Happened</th>
                  <th className="py-2.5 px-4">Item ID</th>
                  <th className="py-2.5 px-4">Details</th>
                  <th className="py-2.5 px-4">Result</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredLogs.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 align-top font-mono text-[11px] text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDateTime(entry.timestamp)}
                    </td>
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <p className="font-semibold text-slate-900">
                        {getAgentLabel(entry.agentName)}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {ACTIVITY_TYPE_LABELS[entry.activityType]}
                      </p>
                    </td>
                    <td className="py-3 px-4 align-top text-slate-800 max-w-[260px]">
                      {entry.action}
                    </td>
                    <td className="py-3 px-4 align-top whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleReferenceClick(entry.referenceId)}
                        className="font-mono font-semibold text-slate-700 hover:text-slate-900 hover:underline"
                      >
                        {entry.referenceId}
                      </button>
                    </td>
                    <td className="py-3 px-4 align-top text-slate-600 max-w-[340px] leading-relaxed">
                      {entry.result}
                    </td>
                    <td className="py-3 px-4 align-top">
                      <ActivityStatusText status={entry.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
