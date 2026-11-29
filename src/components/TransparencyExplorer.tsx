import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from 'recharts';
import { Search, ShieldCheck, Lock } from 'lucide-react';
import { getDemoDocs } from '../lib/demoStore';
import { resolveDemoFlag, subscribeCol } from '../lib/dataLayer';
import { TransparencyAggregate } from '../types/offertrust';
import { formatCurrency } from '../lib/audit';

export function TransparencyExplorer({ compact = false }: { compact?: boolean }) {
  const [records, setRecords] = useState<TransparencyAggregate[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [locationFilter, setLocationFilter] = useState('All');
  const isDemo = resolveDemoFlag();

  useEffect(() => {
    const unsub = subscribeCol<TransparencyAggregate>(
      isDemo,
      'transparencyAggregates',
      [{ field: 'sampleCount', op: '>=', value: 3 }],
      (items) => {
        if (items.length > 0) {
          setRecords(items);
        } else {
          // Public benchmarks gracefully fall back to pre-computed cohort demo benchmarks if Firestore public read is empty
          setRecords(getDemoDocs<TransparencyAggregate>('transparencyAggregates'));
        }
        setLoading(false);
      },
      () => {
        setRecords(getDemoDocs<TransparencyAggregate>('transparencyAggregates'));
        setLoading(false);
      },
    );
    return () => unsub();
  }, [isDemo]);

  const locations = useMemo(() => {
    const set = new Set<string>(['All']);
    records.forEach((r) => set.add(r.location));
    return Array.from(set);
  }, [records]);

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return records.filter((r) => {
      if (r.sampleCount < 3) return false;
      if (locationFilter !== 'All' && r.location !== locationFilter) return false;
      if (!term) return true;
      return (
        r.companyName.toLowerCase().includes(term) ||
        r.jobRole.toLowerCase().includes(term) ||
        r.location.toLowerCase().includes(term)
      );
    });
  }, [records, searchTerm, locationFilter]);

  const chartData = useMemo(
    () =>
      filtered.slice(0, 8).map((r) => ({
        label: `${r.companyName.split(' ')[0]} · ${r.jobRole.split(' ').slice(0, 2).join(' ')}`,
        Min: Number((r.minCtc / 100000).toFixed(2)),
        Median: Number((r.medianCtc / 100000).toFixed(2)),
        Max: Number((r.maxCtc / 100000).toFixed(2)),
      })),
    [filtered],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>Anonymized Cohort Threshold Enforced (n &ge; 3)</span>
          </div>
          <h3 className={compact ? 'text-xl font-bold text-slate-900' : 'text-2xl font-bold text-slate-900'}>
            Verified Compensation Benchmarks
          </h3>
          <p className="text-sm text-slate-600 mt-1 max-w-2xl">
            Aggregated compensation bands across verified offers. Individual candidate identities, emails, and private salary records are never disclosed publicly.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter company or role..."
              className="pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600 w-56"
            />
          </div>
          <select
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value)}
            className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            {locations.map((loc) => (
              <option key={loc} value={loc}>
                {loc === 'All' ? 'All Locations' : loc}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          Loading anonymized benchmarks...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center">
          <Lock className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-900">No cohorts meet the minimum anonymity threshold yet</p>
          <p className="text-xs text-slate-500 mt-1">
            Aggregated benchmarks appear once at least 3 verified offers exist for a company and role cohort.
          </p>
        </div>
      ) : (
        <>
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <div className="flex items-center justify-between mb-4">
              <h4 className="text-sm font-semibold text-slate-900">
                Compensation Range by Company &amp; Role (INR LPA)
              </h4>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {filtered.length} verified cohorts
              </span>
            </div>
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#475569' }} unit="L" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Min" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Median" fill="#059669" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Max" fill="#0f172a" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Company</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Location</th>
                    <th className="py-3 px-4 text-right">Verified / Cohort</th>
                    <th className="py-3 px-4 text-right">Min CTC</th>
                    <th className="py-3 px-4 text-right">Median CTC</th>
                    <th className="py-3 px-4 text-right">Max CTC</th>
                    <th className="py-3 px-4 text-right">Fixed / Var Split</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-sm">
                  {filtered.map((row) => (
                    <tr key={row.aggId} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-medium text-slate-900">
                        {row.companyName}
                        {row.isDemoData && (
                          <span className="ml-2 text-[11px] font-mono text-slate-500">DEMO DATA</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{row.jobRole}</td>
                      <td className="py-3 px-4 text-slate-600">{row.location}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {row.verifiedCount} / {row.sampleCount}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {formatCurrency(row.minCtc)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-emerald-700">
                        {formatCurrency(row.medianCtc)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                        {formatCurrency(row.maxCtc)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {row.avgFixedPct}% / {row.avgVariablePct}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
