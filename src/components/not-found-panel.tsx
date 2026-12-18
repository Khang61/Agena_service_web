import Link from "next/link";
import { Panel } from "@/components/panel";
import { getDict } from "@/i18n/server";

/** Nội dung trang 404 (song ngữ): dùng ở app/not-found (kèm khung portal) và (app)/not-found (đã có khung). */
export async function NotFoundPanel({ loggedIn }: { loggedIn: boolean }) {
  const t = await getDict();
  return (
    <Panel title={t.notFound.title}>
      <div className="flex flex-col items-start gap-4 text-[15px]">
        <p>{t.notFound.text}</p>
        <Link href={loggedIn ? "/" : "/login"} className="valo-btn inline-flex items-center px-5">
          {loggedIn ? t.notFound.home : t.notFound.login}
        </Link>
      </div>
    </Panel>
  );
}
