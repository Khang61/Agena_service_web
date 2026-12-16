/**
 * Chỉ mở các endpoint Better Auth mà app thực sự dùng. Mọi endpoint mặc định khác
 * (sign-up, update-user, change-password...) bị chặn để không vòng qua được
 * kiểm tra tài khoản bị khóa và quy trình do Admin quản lý.
 */
export const ALLOWED_AUTH_PATHS = new Set(["/sign-in/username", "/sign-out", "/get-session"]);
