import { NotFoundPanel } from "@/components/not-found-panel";

/** notFound() trong trang đã đăng nhập (vd /tickets/abc): layout (app) đã có khung + menu, chỉ vẽ nội dung 404. */
export default function AppNotFound() {
  return <NotFoundPanel loggedIn />;
}
