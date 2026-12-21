"use client";

import { SearchIcon } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";

/** Ô tìm kiếm ghi vào ?q= trên URL (chờ 300ms sau khi ngừng gõ). */
export function SearchBox({ placeholder, initial }: { placeholder: string; initial: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [text, setText] = useState(initial);

  useEffect(() => {
    // Chỉ đổi URL khi từ khóa thật sự khác (không chạy lúc mở trang → giữ nguyên ?page=).
    if (text.trim() === (params.get("q") ?? "")) return;
    const id = setTimeout(() => {
      const sp = new URLSearchParams(params.toString());
      if (text.trim()) sp.set("q", text.trim());
      else sp.delete("q");
      sp.delete("page"); // từ khóa mới → về trang 1
      router.replace(`${pathname}?${sp.toString()}`, { scroll: false });
    }, 300);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- chỉ chạy khi từ khóa đổi
  }, [text]);

  return (
    <div className="relative w-full sm:w-80">
      <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={placeholder} className="pl-9" />
    </div>
  );
}
