import React from 'react';
import {
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  ShieldAlert,
  Lock,
  FileWarning,
} from 'lucide-react';

export function StatusBadge({ status }: { status: string }) {
  const s = (status || '').trim();

  if (
    s === 'Verified' ||
    s === 'Approved' ||
    s === 'active' ||
    s === 'Active' ||
    s === 'Accepted' ||
    s === 'Joined' ||
    s === 'Company Confirmed' ||
    s === 'Low' ||
    s === 'Resolved'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-emerald-50 text-emerald-800 border border-emerald-200 whitespace-nowrap">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
        <span>{s === 'active' ? 'Active' : s}</span>
      </span>
    );
  }

  if (
    s === 'Pending' ||
    s === 'pending' ||
    s === 'Pending Verification' ||
    s === 'Submitted' ||
    s === 'Under Review' ||
    s === 'Offered' ||
    s === 'Medium' ||
    s === 'Manual Verification Required' ||
    s === 'Open'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        <span>{s === 'pending' ? 'Pending Approval' : s}</span>
      </span>
    );
  }

  if (
    s === 'Rejected' ||
    s === 'rejected' ||
    s === 'Suspended' ||
    s === 'suspended' ||
    s === 'Revoked' ||
    s === 'Declined' ||
    s === 'Withdrawn' ||
    s === 'High' ||
    s === 'Confirmed_Duplicate'
  ) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-red-50 text-red-800 border border-red-200 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
        <span>{s === 'rejected' ? 'Rejected' : s === 'suspended' ? 'Suspended' : s}</span>
      </span>
    );
  }

  if (s === 'Additional Evidence Required' || s === 'Warning') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-orange-50 text-orange-800 border border-orange-200 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 text-orange-600 shrink-0" />
        <span>{s}</span>
      </span>
    );
  }

  if (s === 'Expired' || s === 'Unavailable' || s === 'Signature Check Unavailable') {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
        <FileWarning className="w-3.5 h-3.5 text-slate-500 shrink-0" />
        <span>{s}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
      <ShieldAlert className="w-3.5 h-3.5 text-slate-500 shrink-0" />
      <span>{s || 'Unknown'}</span>
    </span>
  );
}

export function ConsentLockedBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200 whitespace-nowrap">
      <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
      <span>Consent Required</span>
    </span>
  );
}
