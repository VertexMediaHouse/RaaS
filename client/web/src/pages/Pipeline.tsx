import { GripVertical, MessageCircle } from 'lucide-react';
import { type DragEvent, useState } from 'react';
import { type Deal, type Stage, api, useList } from '../api';
import { ago, inr, inrCompact } from '../format';
import { Avatar, ErrorNote, Loading, PageHeader, ResultBadge, STAGE_LABEL, STAGES, stageColor } from '../ui';

export default function Pipeline() {
  const deals = useList<Deal>('/crm/deals?limit=500');
  const [over, setOver] = useState<Stage>();
  const [error, setError] = useState<string>();

  const move = async (id: string, stage: Stage) => {
    try { await api(`/crm/deals/${id}`, { method: 'PATCH', body: { stage } }); deals.reload(); }
    catch (e) { setError((e as Error).message); }
  };
  const drop = (stage: Stage) => (e: DragEvent) => { e.preventDefault(); setOver(undefined); move(e.dataTransfer.getData('text/plain'), stage); };
  const total = deals.data?.reduce((n, d) => n + (['won', 'lost'].includes(d.stage) ? 0 : d.value_paise), 0) ?? 0;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <PageHeader
        title="Pipeline"
        breadcrumb="Sales"
        sub={<>Every WhatsApp chat starts here. Drag a card or use its menu. <span className="num">{inr(total)}</span> open.</>}
      />
      {(error || deals.error) && <ErrorNote message={(error || deals.error)!} />}
      {deals.loading && <Loading />}
      {deals.data && (
        <div className="grid min-h-0 flex-1 auto-cols-[minmax(200px,1fr)] grid-flow-col gap-4 overflow-x-auto px-6 pb-6 lg:px-8">
          {STAGES.map((stage) => {
            const col = deals.data!.filter((d) => d.stage === stage);
            return (
              <section
                key={stage} aria-label={STAGE_LABEL[stage]}
                onDragOver={(e) => { e.preventDefault(); setOver(stage); }} onDragLeave={() => setOver(undefined)} onDrop={drop(stage)}
                className={`flex min-h-0 flex-col rounded-[14px] p-2 transition-colors ${over === stage ? 'bg-indigo-soft ring-2 ring-indigo/40' : 'bg-[#E9ECF2]'}`}
              >
                <header className="px-2 pt-1.5 pb-3">
                  <span className="block h-1 rounded-full" style={{ background: stageColor(stage) }} />
                  <h2 className="mt-3 flex items-baseline gap-2 font-semibold">
                    {STAGE_LABEL[stage]}
                    <span className="num rounded-full bg-surface px-1.5 text-xs font-medium text-ink-soft">{col.length}</span>
                    <span className="num ml-auto text-xs font-normal text-ink-soft">{inrCompact(col.reduce((n, d) => n + d.value_paise, 0))}</span>
                  </h2>
                </header>
                <ul className="min-h-0 flex-1 space-y-2 overflow-y-auto">
                  {col.length === 0 && <li className="rounded-[10px] border border-dashed border-ink/15 p-4 text-center text-xs text-ink-faint">Drop a lead here</li>}
                  {col.map((d) => (
                    <li
                      key={d.id} draggable onDragStart={(e) => e.dataTransfer.setData('text/plain', d.id)}
                      className="group cursor-grab rounded-[10px] border border-line bg-surface p-3 shadow-[0_1px_2px_rgb(22_32_58/0.06)] hover:border-ink/20 active:cursor-grabbing"
                    >
                      <div className="flex items-start gap-2.5">
                        <Avatar name={d.contact_name} size={32} />
                        <div className="min-w-0 flex-1">
                          <p className="truncate font-medium">{d.contact_name}</p>
                          <p className="num text-xs text-ink-soft">{d.contact_phone}</p>
                        </div>
                        <GripVertical className="size-4 text-ink-faint opacity-0 group-hover:opacity-100" aria-hidden />
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        {d.value_paise > 0
                          ? <span className="num font-semibold">{inr(d.value_paise)}</span>
                          : <span className="text-xs text-ink-faint">No value yet</span>}
                        {d.qualified_at && d.source.startsWith('marketing:') && <span className="ml-auto"><ResultBadge /></span>}
                      </div>
                      <div className="mt-2.5 flex items-center gap-2 border-t border-line pt-2.5 text-xs text-ink-soft">
                        {d.source === 'marketing:whatsapp' && <MessageCircle className="size-3.5 text-success" aria-label="From WhatsApp" />}
                        <span className="num">{ago(d.updated_at)} ago</span>
                        <select
                          aria-label={`Move ${d.contact_name}`} value={d.stage} onChange={(e) => move(d.id, e.target.value as Stage)}
                          className="ml-auto rounded-[6px] border border-line bg-paper px-1 py-0.5 text-xs"
                        >
                          {STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
                        </select>
                      </div>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
