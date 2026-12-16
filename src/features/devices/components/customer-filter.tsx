"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { NativeSelect } from "@/components/native-select";

export function CustomerFilter({ value, customers, allLabel }: { value: number | null; customers: { id: number; name: string }[]; allLabel: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  return (
    <NativeSelect
      className="w-full sm:w-72"
      value={value ?? ""}
      onChange={(e) => {
        const sp = new URLSearchParams(params.toString());
        if (e.target.value) sp.set("customer", e.target.value);
        else sp.delete("customer");
        router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
      }}
    >
      <option value="">{allLabel}</option>
      {customers.map((c) => (
        <option key={c.id} value={c.id}>
          {c.name}
        </option>
      ))}
    </NativeSelect>
  );
}
