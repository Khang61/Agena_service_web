import { redirect } from "next/navigation";

/** Trang Tài khoản đã gộp vào trang Khách hàng (giữ đường dẫn cũ cho dấu trang / liên kết đã lưu). */
export default function UsersPage() {
  redirect("/admin/customers");
}
