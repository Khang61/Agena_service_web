import type { Metadata } from "next";
import { Pagination } from "@/components/pagination";
import { Panel } from "@/components/panel";
import { getDict } from "@/i18n/server";
import { requireUser } from "@/lib/auth/get-session";
import { isStaff } from "@/lib/rbac/role-permissions";
import { TicketFilter } from "@/features/tickets/components/ticket-filter";
import { TicketTable } from "@/features/tickets/components/ticket-table";
import { parseCategory, parseStateFilter } from "@/features/tickets/ticket-constants";
import { listTickets } from "@/features/tickets/ticket-queries";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getDict()).nav.list };
}

const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export default async function TicketListPage({ searchParams }: PageProps<"/tickets">) {
  const [user, t, sp] = await Promise.all([requireUser(), getDict(), searchParams]);
  const staff = isStaff(user.role);
  const category = parseCategory(str(sp.cat), staff);
  const q = str(sp.q).slice(0, 200);
  const state = parseStateFilter(str(sp.state) || undefined);
  const page = Math.max(1, Number.parseInt(str(sp.page), 10) || 1);

  const result = await listTickets(user, { category, q, state, page }, t);
  const rows = result.rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }));

  return (
    <div className="flex flex-col gap-5">
      <Panel title={t.list.filterPanel} bodyClassName="p-5 md:p-8">
        <TicketFilter category={category} q={q} state={state} staff={staff} />
      </Panel>
      <TicketTable rows={rows} staff={staff} />
      <Pagination
        page={result.page}
        pages={result.pages}
        total={result.total}
        params={{ cat: category, q, state }}
        basePath="/tickets"
        t={t}
      />
    </div>
  );
}
