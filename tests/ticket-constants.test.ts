import { describe, expect, it } from "vitest";
import { parseCategory, parseStateFilter, staffTransitionError, waitingDuration } from "@/features/tickets/ticket-constants";

const t0 = new Date("2025-01-10T03:28:00Z");
const plus = (min: number) => new Date(t0.getTime() + min * 60_000);

describe("waitingDuration", () => {
  it("ticket đang mở: tính tới hiện tại", () => {
    const now = plus(29 * 1440 + 17 * 60 + 21);
    expect(waitingDuration({ state: "in_progress", createdAt: t0, stateChangedAt: plus(5) }, now)).toBe("29d17h21m");
  });

  it("ticket đã đóng / đề nghị đóng: dừng ở thời điểm đổi trạng thái", () => {
    const changed = plus(6 * 1440 + 17 * 60 + 3);
    expect(waitingDuration({ state: "closed", createdAt: t0, stateChangedAt: changed }, plus(99_999))).toBe("06d17h03m");
    expect(waitingDuration({ state: "can_be_closed", createdAt: t0, stateChangedAt: changed }, plus(99_999))).toBe("06d17h03m");
  });

  it("không âm khi đồng hồ lệch", () => {
    expect(waitingDuration({ state: "opened", createdAt: t0, stateChangedAt: t0 }, plus(-10))).toBe("00d00h00m");
  });
});

describe("tham số lọc", () => {
  it("trạng thái lạ → mặc định Đang mở", () => {
    expect(parseStateFilter("xyz")).toBe("open");
    expect(parseStateFilter("waiting")).toBe("waiting");
    expect(parseStateFilter("all")).toBe("all");
  });

  it("khách hàng không được lọc theo cột Khách hàng", () => {
    expect(parseCategory("customer", false)).toBe("ticket");
    expect(parseCategory("customer", true)).toBe("customer");
    expect(parseCategory("serial", false)).toBe("serial");
    expect(parseCategory(undefined, true)).toBe("ticket");
  });
});

describe("quy tắc nhân viên đổi trạng thái", () => {
  const base = { assignee: "ktv", prevAssignee: "ktv", issueFixed: false, reason: null } as const;

  it("từ Đang xử lý trở đi phải có KTV; Đã tiếp nhận thì không cần", () => {
    expect(staffTransitionError({ ...base, from: "requested", to: "opened", assignee: null, prevAssignee: null })).toBeNull();
    for (const to of ["in_progress", "waiting", "can_be_closed"] as const)
      expect(staffTransitionError({ ...base, from: "opened", to, assignee: null, prevAssignee: null })?.key).toBe("needsTechnician");
    expect(staffTransitionError({ ...base, from: "requested", to: "closed", assignee: null, prevAssignee: null, issueFixed: true })?.key).toBe("needsTechnician");
  });

  it("không bỏ KTV khi đang xử lý; ticket cũ thiếu KTV vẫn sửa được ô khác nếu không đổi trạng thái", () => {
    expect(staffTransitionError({ ...base, from: "in_progress", to: "in_progress", assignee: null })?.key).toBe("needsTechnician");
    expect(staffTransitionError({ ...base, from: "in_progress", to: "in_progress", assignee: null, prevAssignee: null })).toBeNull();
  });

  it("đóng: phải tick Đã khắc phục hoặc ghi lý do", () => {
    expect(staffTransitionError({ ...base, from: "in_progress", to: "closed" })?.key).toBe("closeReasonRequired");
    expect(staffTransitionError({ ...base, from: "in_progress", to: "closed", reason: "  " })?.key).toBe("closeReasonRequired");
    expect(staffTransitionError({ ...base, from: "in_progress", to: "closed", issueFixed: true })).toBeNull();
    expect(staffTransitionError({ ...base, from: "in_progress", to: "closed", reason: "Khách không phản hồi" })).toBeNull();
  });

  it("mở lại ticket đã đóng: phải ghi lý do", () => {
    expect(staffTransitionError({ ...base, from: "closed", to: "opened" })?.key).toBe("reopenReasonRequired");
    expect(staffTransitionError({ ...base, from: "closed", to: "in_progress", reason: "Lỗi tái phát" })).toBeNull();
  });
});
