import { type ChannelAccount, useList } from '../../api';
import { ago } from '../../format';
import { Chip, Panel } from '../../kit';
import { ErrorNote, Loading, PageHeader, btn } from '../../ui';

type Connection = { id: string; provider: string; external_account_id: string; status: string; updated_at: string };
// What RaaS connects today: a channel account (marketing) or a core connection. `to`: the screen that manages it.
export const BUILT: { group: string; name: string; what: string; channel?: string; provider?: string; to: string }[] = [
  { group: 'Messaging and calls', name: 'WhatsApp Business', what: 'Inbox, replies and campaigns.', channel: 'whatsapp', to: 'whatsapp' },
  { group: 'Messaging and calls', name: 'Email', what: 'Follow-ups from your own mailbox.', channel: 'email', to: 'email' },
  { group: 'Messaging and calls', name: 'SMS', what: 'Text messages in the inbox.', channel: 'sms', to: 'inbox' },
  { group: 'Messaging and calls', name: 'Voice line', what: 'Calls for the call log and AI calls.', channel: 'voice', to: 'ai-calls' },
  { group: 'Social and Google', name: 'Google Business Profile and Ads', what: 'Profile, reviews and ad spend.', provider: 'google', to: 'google' },
  { group: 'Social and Google', name: 'Instagram', what: 'Messages and posts.', channel: 'instagram', to: 'social' },
  { group: 'Social and Google', name: 'Facebook', what: 'Page messages and posts.', channel: 'facebook', to: 'social' },
  { group: 'Social and Google', name: 'LinkedIn', what: 'Company page posts.', channel: 'linkedin', to: 'social' },
];
// From the design, with no connector in RaaS yet. Named only: nothing is claimed about what they will do.
const LATER = ['Outlook / Microsoft 365', 'ElevenLabs', 'Meta lead ads', 'IndiaMART', 'JustDial', 'Razorpay', 'TallyPrime', 'Zoho Books', 'Payroll'];

const masked = (phone: string) => (phone.length > 10 ? `${phone.slice(0, 6)} •••• ${phone.slice(-4)}` : phone);

export default function Integrations() {
  const accounts = useList<ChannelAccount>('/marketing/channel-accounts?limit=500');
  const connections = useList<Connection>('/connections?limit=500');
  const err = accounts.error || connections.error;
  const state = (c: (typeof BUILT)[number]): [boolean, string] => {
    if (c.provider) {
      const conn = connections.data?.find((x) => x.provider === c.provider && x.status === 'active');
      return conn ? [true, `${conn.external_account_id || 'Connected'} · ${ago(conn.updated_at)}`] : [false, '–'];
    }
    const mine = (accounts.data ?? []).filter((a) => a.channel === c.channel && a.status === 'active');
    return mine.length ? [true, mine.map((a) => (a.display_phone ? masked(a.display_phone) : a.display_name)).join(', ')] : [false, '–'];
  };

  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Integrations" breadcrumb="Settings" sub="Connect your accounts once. Usage-based costs (WhatsApp, voice) stay on your own accounts." />
      {err && <ErrorNote message={err} />}
      {!accounts.data || !connections.data ? !err && <Loading /> : (
        <div className="space-y-6 px-6 lg:px-8">
          {[...new Set(BUILT.map((c) => c.group))].map((group) => (
            <section key={group} className="space-y-3">
              <h2 className="text-[15px] font-semibold">{group}</h2>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {BUILT.filter((c) => c.group === group).map((c) => {
                  const [on, detail] = state(c);
                  return (
                    <article key={c.name} className="flex flex-col gap-2 rounded-[14px] border border-line bg-surface p-4" aria-label={c.name}>
                      <Chip tone={on ? 'good' : 'plain'}>{on ? 'Connected' : 'Not connected'}</Chip>
                      <h3 className="text-[14px] font-semibold">{c.name}</h3>
                      <p className="flex-1 text-xs text-ink-soft">{c.what}</p>
                      <div className="flex items-center justify-between gap-2 border-t border-line pt-2.5">
                        <span className="num min-w-0 truncate text-xs">{detail}</span>
                        {(on || c.provider) && <a href={`#/${c.to}`} className={btn.ghost}>{on ? 'Manage' : 'Connect'}</a>}
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
          <Panel title="Not in RaaS yet">
            <p className="p-5 text-[13px] text-ink-soft">{LATER.join(' · ')}. These have no connector yet. Email, SMS, voice and social accounts have no self-serve connect screen yet; WhatsApp and Google connect from their own screens.</p>
          </Panel>
        </div>
      )}
    </div>
  );
}
