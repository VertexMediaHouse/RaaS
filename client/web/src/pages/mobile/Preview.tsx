import { PageHeader } from '../../ui';
import Alerts from './Alerts';
import Google from './Google';
import Today from './Today';
import WhatsApp from './WhatsApp';

const FRAMES = [
  ['Today', Today],
  ['Alerts', Alerts],
  ['WhatsApp', WhatsApp],
  ['Google', Google],
] as const;

/** Web preview of the mobile app screens until the Expo app exists. */
export default function MobilePreview() {
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-10">
      <PageHeader title="Mobile app" breadcrumb="Dashboard" sub="Screens of the field companion app, as designed." />
      <div className="flex flex-wrap gap-8 px-6 lg:px-8">
        {FRAMES.map(([label, Frame]) => (
          <figure key={label} className="m-0 flex flex-col gap-2">
            <figcaption className="text-xs font-medium text-ink-soft">{label}</figcaption>
            <div className="overflow-hidden rounded-[32px] border border-line shadow-sm"><Frame /></div>
          </figure>
        ))}
      </div>
    </div>
  );
}
