import React, { useEffect } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Clock,
  Info,
  ShieldAlert,
  Truck,
  Wrench,
  X,
} from 'lucide-react';
import type {
  ActivityStatus,
  ActivityType,
  AgentExecutionStatus,
  AgentRoleName,
  IncidentStatus,
  OrderDeliveryStatus,
  RouteHazardStatus,
  SeverityLevel,
  StockStatus,
  VehicleStatus,
} from '../../types/resqswarm';
import type { ToastMessage } from '../../context/ResqSwarmContext';

export const AGENT_DISPLAY_NAMES: Record<AgentRoleName | 'Operations Desk', string> = {
  'Emergency Monitoring Agent': 'Emergency Checker',
  'Supply Management Agent': 'Supply Checker',
  'Route Planning Agent': 'Route Checker',
  'Fleet Coordination Agent': 'Vehicle Manager',
  'Central Coordination Agent': 'Main Coordinator',
  'Operations Desk': 'Help Desk',
};

export const ACTIVITY_TYPE_LABELS: Record<ActivityType, string> = {
  Monitoring: 'Emergency Check',
  Inventory: 'Supplies',
  Routing: 'Delivery Routes',
  Fleet: 'Vehicles',
  Coordination: 'Team Plan',
  Dispatch: 'Supply Delivery',
};

export const ORDER_STATUS_LABELS: Record<OrderDeliveryStatus, string> = {
  Pending: 'Waiting',
  Assigned: 'Ready to Go',
  'In Transit': 'On the Way',
  Delivered: 'Delivered Successfully',
};

export const INCIDENT_STATUS_LABELS: Record<IncidentStatus, string> = {
  Active: 'Open',
  Responding: 'Help on the Way',
  Contained: 'Under Control',
  Resolved: 'Finished',
};

export const VEHICLE_STATUS_LABELS: Record<VehicleStatus, string> = {
  Available: 'Ready',
  Assigned: 'Assigned',
  'In Transit': 'On the Way',
  Maintenance: 'In Repair',
};

export function getAgentLabel(name: AgentRoleName | 'Operations Desk' | string): string {
  return AGENT_DISPLAY_NAMES[name as AgentRoleName | 'Operations Desk'] ?? name;
}

export function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString([], {
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function SeverityText({ severity }: { severity: SeverityLevel }) {
  const styles: Record<SeverityLevel, { color: string; Icon: React.ElementType }> = {
    Critical: { color: 'text-red-700 font-semibold', Icon: ShieldAlert },
    High: { color: 'text-orange-700 font-semibold', Icon: AlertTriangle },
    Medium: { color: 'text-amber-700 font-medium', Icon: AlertCircle },
    Low: { color: 'text-slate-600 font-medium', Icon: Info },
  };
  const { color, Icon } = styles[severity];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs whitespace-nowrap ${color}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{severity}</span>
    </span>
  );
}

export function IncidentStatusText({ status }: { status: IncidentStatus }) {
  const styles: Record<IncidentStatus, string> = {
    Active: 'text-red-700 font-medium',
    Responding: 'text-orange-700 font-medium',
    Contained: 'text-slate-700 font-medium',
    Resolved: 'text-emerald-700 font-medium',
  };
  return (
    <span className={`text-xs whitespace-nowrap ${styles[status]}`}>
      {INCIDENT_STATUS_LABELS[status]}
    </span>
  );
}

export function StockStatusText({ status }: { status: StockStatus }) {
  if (status === 'Out of Stock') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
        <Ban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Out of Stock
      </span>
    );
  }
  if (status === 'Low Stock') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Running Low
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Available
    </span>
  );
}

export function VehicleStatusText({ status }: { status: VehicleStatus }) {
  if (status === 'Available') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Ready
      </span>
    );
  }
  if (status === 'In Transit') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 whitespace-nowrap">
        <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        On the Way
      </span>
    );
  }
  if (status === 'Assigned') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-900 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Assigned
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 whitespace-nowrap">
      <Wrench className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      In Repair
    </span>
  );
}

export function HazardStatusText({ status }: { status: RouteHazardStatus }) {
  if (status === 'Safe') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Safe (sample check)
      </span>
    );
  }
  if (status === 'Caution') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Use Caution (sample check)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 whitespace-nowrap">
      <Ban className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Road Blocked (sample check)
    </span>
  );
}

export function OrderStatusText({ status }: { status: OrderDeliveryStatus }) {
  if (status === 'Delivered') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Delivered Successfully
      </span>
    );
  }
  if (status === 'In Transit') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-orange-700 whitespace-nowrap">
        <Truck className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        On the Way
      </span>
    );
  }
  if (status === 'Assigned') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-900 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Ready to Go
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap">
      <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Waiting
    </span>
  );
}

export function AgentStatusText({ status }: { status: AgentExecutionStatus }) {
  if (status === 'Completed') {
    return <span className="text-xs font-medium text-emerald-700 whitespace-nowrap">Done</span>;
  }
  if (status === 'Running') {
    return <span className="text-xs font-semibold text-orange-700 whitespace-nowrap">Working…</span>;
  }
  if (status === 'Warning') {
    return <span className="text-xs font-semibold text-orange-700 whitespace-nowrap">Needs Attention</span>;
  }
  return <span className="text-xs font-medium text-slate-500 whitespace-nowrap">Ready</span>;
}

export function ActivityStatusText({ status }: { status: ActivityStatus }) {
  if (status === 'Success') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Done
      </span>
    );
  }
  if (status === 'Warning') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-orange-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        Attention
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 whitespace-nowrap">
      <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Problem
    </span>
  );
}

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  size?: 'md' | 'lg' | 'xl';
  children: React.ReactNode;
}

export function Modal({ open, onClose, title, subtitle, size = 'lg', children }: ModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const maxWidthClass =
    size === 'md' ? 'max-w-lg' : size === 'xl' ? 'max-w-4xl' : 'max-w-2xl';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-title"
    >
      <div
        className={`w-full ${maxWidthClass} bg-white border border-slate-200 rounded-lg shadow-xl my-auto max-h-[90vh] flex flex-col`}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200 shrink-0">
          <div className="min-w-0">
            <h2 id="modal-title" className="text-base font-semibold text-slate-900">
              {title}
            </h2>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md transition-colors shrink-0"
            aria-label="Close window"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="px-6 py-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

interface ConfirmDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  destructive?: boolean;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  destructive = true,
}: ConfirmDialogProps) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="md">
      <p className="text-sm text-slate-600 leading-relaxed">{description}</p>
      <div className="flex items-center justify-end gap-3 mt-6 pt-4 border-t border-slate-200">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => {
            onConfirm();
            onClose();
          }}
          className={`px-4 py-2 text-sm font-medium text-white rounded-md transition-colors whitespace-nowrap ${
            destructive ? 'bg-red-600 hover:bg-red-700' : 'bg-slate-900 hover:bg-slate-800'
          }`}
        >
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

interface EmptyStateProps {
  icon: React.ElementType;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ icon: Icon, title, description, actionLabel, onAction }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-6">
      <div className="w-10 h-10 rounded-md bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 mb-3">
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      <p className="text-xs text-slate-500 mt-1 max-w-md">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-full max-w-sm pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const iconColor =
          toast.type === 'success'
            ? 'text-emerald-600'
            : toast.type === 'error'
              ? 'text-red-600'
              : toast.type === 'warning'
                ? 'text-orange-600'
                : 'text-slate-600';
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? AlertCircle
              : toast.type === 'warning'
                ? AlertTriangle
                : Info;

        return (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-start gap-3 bg-white border border-slate-200 rounded-md shadow-lg px-4 py-3"
          >
            <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-900">{toast.title}</p>
              {toast.description && (
                <p className="text-xs text-slate-600 mt-0.5 leading-snug">{toast.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-slate-400 hover:text-slate-700 p-0.5 shrink-0"
              aria-label="Close alert"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
