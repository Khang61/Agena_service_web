"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { NativeSelect } from "@/components/native-select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useI18n } from "@/i18n/client";
import {
  DEFAULT_STATE_FILTER,
  FILTER_CATEGORIES,
  type FilterCategory,
  STAFF_ONLY_CATEGORIES,
  STATE_FILTERS,
  type StateFilter,
} from "../ticket-constants";

const CATEGORY_LABEL: Record<FilterCategory, keyof ReturnType<typeof useI18n>["t"]["list"]["col"]> = {
  ticket: "ticket",
  customer: "customer",
  custTech: "custTech",
  deviceName: "deviceName",
  serial: "serial",
  hp: "hp",
  requestDate: "requestDate",
  state: "state",
  waitingSince: "waitingSince",
  agenaTech: "agenaTech",
  deliveryDate: "deliveryDate",
  errorDescription: "errorDescription",
};

/** Bộ lọc ticket: đổi lựa chọn là lọc ngay (gõ từ khóa thì chờ 300ms). */
export function TicketFilter({ category, q, state, staff }: { category: FilterCategory; q: string; state: StateFilter; staff: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [text, setText] = useState(q);
  const first = useRef(true);

  function push(next: { cat?: string; q?: string; state?: string }) {
    const sp = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) sp.set(k, v);
      else sp.delete(k);
    }
    sp.delete("page");
    router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
  }

  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const id = setTimeout(() => push({ q: text.trim() }), 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi từ khóa đổi
  }, [text]);

  const categories = FILTER_CATEGORIES.filter((c) => staff || !STAFF_ONLY_CATEGORIES.includes(c));
  const stateLabel = (s: StateFilter) => (s === "all" || s === "open" ? t.stateFilter[s] : t.states[s]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,14rem)_minmax(0,20rem)]">
        <label className="flex flex-col gap-1.5">
          <span className="text-base text-foreground">{t.list.filterCategory}</span>
          <NativeSelect value={category} onChange={(e) => push({ cat: e.target.value })}>
            {categories.map((c) => (
              <option key={c} value={c}>
                {t.list.col[CATEGORY_LABEL[c]]}
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-base text-foreground">{t.list.setFilter}</span>
          <Input value={text} onChange={(e) => setText(e.target.value)} type="search" />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-base text-foreground">{t.list.filterState}</span>
          <NativeSelect value={state} onChange={(e) => push({ state: e.target.value })}>
            {STATE_FILTERS.map((s) => (
              <option key={s} value={s}>
                {stateLabel(s)}
              </option>
            ))}
          </NativeSelect>
        </label>
      </div>
      <div>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="px-5"
          onClick={() => {
            setText("");
            router.replace(`${pathname}?state=${DEFAULT_STATE_FILTER}`, { scroll: false });
          }}
        >
          {t.list.reset}
        </Button>
      </div>
    </div>
  );
}
