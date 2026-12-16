export const PERMISSIONS = [
  "ticket.create", // tạo ticket (khách: cho máy của mình; nhân viên: cho mọi khách hàng)
  "ticket.view_all", // thấy ticket của mọi khách hàng
  "ticket.manage", // đổi trạng thái, phân công
  "customer.manage",
  "device.manage",
  "model.manage", // danh mục dòng máy (chỉ Admin)
  "user.manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];
