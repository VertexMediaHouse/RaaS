import { Plug } from 'lucide-react';
import { useState } from 'react';
import { type ChannelAccount, type MarketingSummary, useApi, useList } from '../../api';
import { ago, inr, inrCompact } from '../../format';
import { Card, Cards, Chip, DataTable, PERIODS, type PeriodName, Panel, pct, periodRange, plural, rangeQuery, td, tdNum } from '../../kit';
import { CHANNEL_LABEL, Empty, ErrorNote, Loading, PageHeader, SegmentedTabs, btn } from '../../ui';
import type { SalesSummary } from './data';

const BUILT_IN = ['manual', 'website', 'unknown']; // no account to connect

export default function LeadSources() {
  const [period, setPeriod] = useState<PeriodName>('This month');
  const q = rangeQuery(periodRange(period));
  const s = useApi<SalesSummary>(`/crm/summary?${q}`);
  const m = useApi<MarketingSummary>(`/marketing/summary?${q}`); // spend; missing without Marketing access
  const accounts = useList<ChannelAccount>('/marketing/channel-accounts?limit=200');
  const d = s.data;
  const spend = (c: string) => m.data?.spend_paise.by_channel[c] ?? 0;
  const status = (c: string) => {
    if (BUILT_IN.includes(c)) return <Chip>built in</Chip>;
    const a = accounts.data?.filter((x) => x.channel === c) ?? [];
    return !a.length ? <Chip tone="warn">not connected</Chip> : a.some((x) => x.status === 'active') ? <Chip tone="good">connected</Chip> : <Chip tone="bad">{a[0].status}</Chip>;
  };
  // Paid channels with no leads in the period still show, so their spend is seen.
  const rows = d ? [...d.by_source, ...Object.keys(m.data?.spend_paise.by_channel ?? {}).filter((c) => !d.by_source.some((r) => r.channel === c))
    .map((channel) => ({ channel, leads: 0, won: 0, won_paise: 0, last_lead_at: null }))] : [];
  const best = [...rows].sort((a, b) => b.won_paise - a.won_paise)[0];
  const paidLeads = rows.filter((r) => spend(r.channel) > 0).reduce((n, r) => n + r.leads, 0);
  const totalSpend = m.data?.spend_paise.total ?? 0;

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Lead sources" breadcrumb="Sales" sub="Where leads come from, what they cost, and what they bring in.">
        <SegmentedTabs options={PERIODS} value={period} onChange={setPeriod} />
        <a href="#/settings" className={btn.ghost}><Plug className="size-4" />Add a source</a>
      </PageHeader>
      {s.error && <ErrorNote message={s.error} />}
      {!d ? !s.error && <Loading /> : (
        <div className="space-y-5 px-6 lg:px-8">
          <Cards>
            <Card label="Leads" value={d.leads.total}><span>{plural(rows.filter((r) => r.leads).length, 'source')}</span></Card>
            <Card label="Best source" value={best?.won_paise ? CHANNEL_LABEL[best.channel] ?? best.channel : '–'}>
              {best?.won_paise ? <span>{inrCompact(best.won_paise)} won, {pct(best.won_paise, d.closed.won_paise)}% of revenue</span> : <span>no deals won yet</span>}
            </Card>
            <Card label="Spend" value={m.data ? inrCompact(totalSpend) : '–'}><span>{m.data ? 'ads and paid channels' : 'needs Marketing access'}</span></Card>
            <Card label="Cost per paid lead" value={paidLeads ? inr(Math.round(totalSpend / paidLeads)) : '–'}><span>spend ÷ leads from paid sources</span></Card>
          </Cards>
          <Panel title={`Sources, ${period.toLowerCase()}`} right={<span>revenue is deals won, by the lead's first source</span>} flush>
            {rows.length ? (
              <DataTable head={['Source', 'Status', '>Leads', '>Won', '>Revenue', '>Spend', '>Cost per lead', 'Last lead']} minWidth={820}>
                {rows.map((r) => (
                  <tr key={r.channel}>
                    <td className={`${td} font-medium`}>{CHANNEL_LABEL[r.channel] ?? r.channel}</td>
                    <td className={td}>{status(r.channel)}</td>
                    <td className={tdNum}>{r.leads}</td>
                    <td className={tdNum}>{r.won} <span className="text-xs text-ink-soft">({pct(r.won, r.leads)}%)</span></td>
                    <td className={tdNum}>{inr(r.won_paise)}</td>
                    <td className={tdNum}>{spend(r.channel) ? inr(spend(r.channel)) : '–'}</td>
                    <td className={tdNum}>{spend(r.channel) && r.leads ? inr(Math.round(spend(r.channel) / r.leads)) : '–'}</td>
                    <td className={`${td} text-ink-soft`}>{r.last_lead_at ? `${ago(r.last_lead_at)} ago` : '–'}</td>
                  </tr>
                ))}
              </DataTable>
            ) : <Empty title="No leads in this period" />}
          </Panel>
        </div>
      )}
    </div>
  );
}
