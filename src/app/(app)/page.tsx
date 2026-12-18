import Link from "next/link";
import { Panel } from "@/components/panel";
import { fmt } from "@/i18n";
import { getDict } from "@/i18n/server";
import { requireUser } from "@/lib/auth/get-session";
import { getHomeStats } from "@/features/tickets/ticket-queries";

/** Câu có chèn con số dạng link (vd "Bạn có [0] ticket đang mở."). */
function LinkedLine({ template, count, href }: { template: string; count: number; href: string }) {
  const [before, after] = template.split("{link}");
  return (
    <p>
      {before}
      <Link href={href} className="font-medium text-primary underline underline-offset-2">
        {count}
      </Link>
      {after}
    </p>
  );
}

export default async function HomePage() {
  const [user, t] = await Promise.all([requireUser(), getDict()]);
  const stats = await getHomeStats(user);
  const inputs = stats.inputs;

  return (
    <Panel title={t.home.panel}>
      <div className="flex flex-col gap-5 text-base text-foreground sm:pl-14">
        <p>{fmt(t.home.hello, { name: user.name })}</p>
        {stats.kind === "customer" ? (
          <>
            <LinkedLine template={t.home.openTickets} count={stats.open} href="/tickets?state=open" />
            <LinkedLine template={t.home.waitingTickets} count={stats.waiting} href="/tickets?state=waiting" />
          </>
        ) : (
          <>
            <LinkedLine template={t.home.staffOpen} count={stats.open} href="/tickets?state=open" />
            <LinkedLine template={t.home.staffRequested} count={stats.requested} href="/tickets?state=requested" />
            <LinkedLine template={t.home.staffMine} count={stats.mine} href={`/tickets?state=open&cat=agenaTech&q=${encodeURIComponent(user.name)}`} />
            <LinkedLine template={t.home.staffWaiting} count={stats.waiting} href="/tickets?state=waiting" />
          </>
        )}
        {inputs.total === 0 ? (
          <p>{stats.kind === "customer" ? t.home.noNewInputs : t.home.staffNoNewInputs}</p>
        ) : (
          <div>
            <p>{inputs.total === 1
                ? stats.kind === "customer"
                  ? t.home.newInputsOne
                  : t.home.staffNewInputsOne
                : fmt(stats.kind === "customer" ? t.home.newInputs : t.home.staffNewInputs, { count: inputs.total })}</p>
            <ul className="mt-2 list-disc space-y-1 pl-6">
              {inputs.tickets.map((r) => (
                <li key={r.ticketId}>
                  <Link href={`/tickets/${r.ticketId}`} className="text-primary underline-offset-2 hover:underline">
                    {fmt(t.home.ticketLine, { id: r.ticketId, device: r.deviceName, count: r.n })}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </Panel>
  );
}
