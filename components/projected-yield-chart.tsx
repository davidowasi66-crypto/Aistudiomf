'use client'

import { useEffect, useMemo, useState } from 'react'
import { BarChart3 } from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

export type ProjectedYieldPlanSummary = {
  planId: number
  planName: string
  durationDays: number
  count: number
  principal: number
  accrued: number
  projectedYield: number
}

type DurationBucket = {
  durationKey: number
  label: string
  fullLabel: string
  projectedYield: number
  principal: number
  accrued: number
  sharePct: number
  contracts: number
  planNames: string[]
}

type MetricView = 'amount' | 'share'

function formatCompactUsdt(value: number): string {
  if (!Number.isFinite(value)) return '0'
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(1)}k`
  return Math.round(value).toLocaleString('en-US')
}

function formatUsdt(value: number): string {
  return `${Math.round(value || 0).toLocaleString('en-US')} USDT`
}

function DurationTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: Array<{ payload?: DurationBucket }>
}) {
  if (!active || !payload?.length || !payload[0]?.payload) return null
  const bucket = payload[0].payload
  return (
    <div className="rounded-xl border border-slate-700 bg-[#0d1522] px-3.5 py-3 text-xs text-slate-200 shadow-xl">
      <p className="font-semibold text-white">{bucket.fullLabel}</p>
      <p className="mt-0.5 text-slate-400">
        {bucket.planNames.length} {bucket.planNames.length === 1 ? 'plan' : 'plans'} · {bucket.contracts}{' '}
        {bucket.contracts === 1 ? 'contract' : 'contracts'}
      </p>
      <dl className="mt-2.5 space-y-1.5 border-t border-slate-800 pt-2 tabular-nums">
        <div className="flex items-center justify-between gap-6">
          <dt className="text-slate-400">Projected yield</dt>
          <dd className="font-semibold text-emerald-300">{formatUsdt(bucket.projectedYield)}</dd>
        </div>
        <div className="flex items-center justify-between gap-6">
          <dt className="text-slate-400">Yield share</dt>
          <dd className="font-medium text-white">{bucket.sharePct.toFixed(1)}%</dd>
        </div>
        <div className="flex items-center justify-between gap-6">
          <dt className="text-slate-400">Principal</dt>
          <dd className="text-slate-300">{formatUsdt(bucket.principal)}</dd>
        </div>
        <div className="flex items-center justify-between gap-6">
          <dt className="text-slate-400">Accrued to date</dt>
          <dd className="text-slate-300">{formatUsdt(bucket.accrued)}</dd>
        </div>
      </dl>
      {bucket.planNames.length > 0 && (
        <p className="mt-2 max-w-[240px] truncate border-t border-slate-800 pt-2 text-[11px] text-slate-400">
          {bucket.planNames.join(', ')}
        </p>
      )}
    </div>
  )
}

export function ProjectedYieldChart({
  summaries,
  isLoading,
}: {
  summaries: ProjectedYieldPlanSummary[]
  isLoading: boolean
}) {
  const [mounted, setMounted] = useState(false)
  const [view, setView] = useState<MetricView>('amount')
  const [activeIndex, setActiveIndex] = useState<number | null>(null)

  useEffect(() => {
    setMounted(true)
  }, [])

  const buckets = useMemo<DurationBucket[]>(() => {
    const grouped = new Map<number, Omit<DurationBucket, 'sharePct'>>()
    for (const plan of summaries) {
      const key = plan.durationDays > 0 ? plan.durationDays : -1
      const current = grouped.get(key) ?? {
        durationKey: key,
        label: key > 0 ? `${key}d` : 'N/A',
        fullLabel: key > 0 ? `${key} ${key === 1 ? 'day' : 'days'} term` : 'Unspecified duration',
        projectedYield: 0,
        principal: 0,
        accrued: 0,
        contracts: 0,
        planNames: [],
      }
      current.projectedYield += Number(plan.projectedYield || 0)
      current.principal += Number(plan.principal || 0)
      current.accrued += Number(plan.accrued || 0)
      current.contracts += Number(plan.count || 0)
      if (plan.planName && !current.planNames.includes(plan.planName)) {
        current.planNames.push(plan.planName)
      }
      grouped.set(key, current)
    }

    const list = [...grouped.values()].sort((a, b) => {
      if (a.durationKey === -1) return 1
      if (b.durationKey === -1) return -1
      return a.durationKey - b.durationKey
    })

    const totalProjected = list.reduce((sum, item) => sum + item.projectedYield, 0)
    return list.map((item) => ({
      ...item,
      sharePct: totalProjected > 0 ? (item.projectedYield / totalProjected) * 100 : 0,
    }))
  }, [summaries])

  const totalProjected = useMemo(
    () => buckets.reduce((sum, item) => sum + item.projectedYield, 0),
    [buckets],
  )

  const dataKey = view === 'amount' ? 'projectedYield' : 'sharePct'

  if (isLoading) {
    return (
      <div className="flex h-72 items-end gap-4 rounded-lg border border-slate-800/80 bg-slate-900/30 p-6" aria-label="Loading projected yield chart">
        {[42, 68, 92, 54, 76].map((height, index) => (
          <div key={index} className="flex flex-1 flex-col items-center gap-2">
            <div className="w-full animate-pulse rounded-t-md bg-slate-800" style={{ height: `${height}%` }} />
            <div className="h-3 w-10 animate-pulse rounded bg-slate-800" />
          </div>
        ))}
      </div>
    )
  }

  if (!buckets.length) {
    return (
      <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-slate-800/80 bg-slate-900/30 px-4 text-center">
        <BarChart3 size={22} className="mb-2 text-slate-600" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-300">No projected yield distribution yet</p>
        <p className="mt-1 max-w-sm text-xs text-slate-500">
          Projected yield grouped by plan duration will appear once active or matured contracts are returned.
        </p>
      </div>
    )
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-slate-400 tabular-nums">
          <span>{buckets.length} duration {buckets.length === 1 ? 'tier' : 'tiers'}</span>
          <span aria-hidden="true">·</span>
          <span>Total {formatUsdt(totalProjected)}</span>
        </div>
        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/80 p-1" role="group" aria-label="Chart metric">
          <button
            type="button"
            onClick={() => setView('amount')}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              view === 'amount' ? 'bg-emerald-500/15 text-emerald-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Yield (USDT)
          </button>
          <button
            type="button"
            onClick={() => setView('share')}
            className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
              view === 'share' ? 'bg-emerald-500/15 text-emerald-300' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Share (%)
          </button>
        </div>
      </div>

      <div className="h-72 w-full" aria-label="Projected yield distribution grouped by plan duration">
        {mounted ? (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={buckets}
              margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
              onMouseLeave={() => setActiveIndex(null)}
            >
              <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="label"
                axisLine={false}
                tickLine={false}
                tick={{ fill: '#94a3b8', fontSize: 12 }}
                dy={6}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                width={58}
                tick={{ fill: '#94a3b8', fontSize: 12 }}
                tickFormatter={(value: number) =>
                  view === 'amount' ? formatCompactUsdt(value) : `${Math.round(value)}%`
                }
              />
              <Tooltip
                cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                content={<DurationTooltip />}
              />
              <Bar
                dataKey={dataKey}
                radius={[6, 6, 0, 0]}
                maxBarSize={56}
                isAnimationActive={false}
                onMouseEnter={(_, index) => setActiveIndex(index)}
              >
                {buckets.map((entry, index) => (
                  <Cell
                    key={entry.durationKey}
                    fill={activeIndex === index ? '#6ee7b7' : '#34d399'}
                    fillOpacity={activeIndex == null || activeIndex === index ? 1 : 0.72}
                  />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-full w-full rounded-lg bg-slate-900/20" />
        )}
      </div>
    </div>
  )
}
