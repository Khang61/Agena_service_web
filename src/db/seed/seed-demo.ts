import "dotenv/config";
import { randomUUID } from "node:crypto";
import { hashPassword } from "better-auth/crypto";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { syntheticEmail } from "../../lib/auth/username";
import { accounts, customers, deviceModels, devices, handpieces, spareParts, ticketEntries, tickets, users } from "../schema";

/**
 * Dữ liệu mẫu để dùng thử (CHỈ chạy trên database thử nghiệm, không chạy trên database thật).
 * Mọi tài khoản mẫu có mật khẩu: demo1234
 */
async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("Thiếu DATABASE_URL");
  const pool = new Pool({ connectionString: url, max: 1 });
  const db = drizzle({ client: pool, casing: "snake_case" });
  const hash = await hashPassword("demo1234");

  try {
    await db.transaction(async (tx) => {
      const mkUser = async (username: string, name: string, role: "admin" | "technician" | "customer", customerId: number | null = null) => {
        const id = randomUUID();
        await tx.insert(users).values({ id, name, username, displayUsername: username, email: syntheticEmail(username), role, customerId });
        await tx.insert(accounts).values({ id: randomUUID(), accountId: id, providerId: "credential", userId: id, password: hash });
        return id;
      };

      const [c1, c2] = await tx
        .insert(customers)
        .values([
          { name: "Phòng khám Da liễu Ánh Dương", contactPerson: "BS. Nguyễn Minh", phone: "0901 234 567", address: "12 Lê Lợi, Q.1, TP.HCM" },
          { name: "Spa Hoa Sen", contactPerson: "Chị Lan", phone: "0912 345 678", address: "45 Trần Phú, Hà Nội" },
        ])
        .returning({ id: customers.id });

      const admin = await mkUser("demo.admin", "Quản trị Demo", "admin");
      const tech = await mkUser("ktv.an", "KTV Trần An", "technician");
      const cust1 = await mkUser("anhduong", "Kỹ thuật Ánh Dương", "customer", c1.id);
      await mkUser("hoasen", "Kỹ thuật Hoa Sen", "customer", c2.id);

      // Dòng máy do migration tạo sẵn.
      const models = new Map((await tx.select({ id: deviceModels.id, name: deviceModels.name }).from(deviceModels)).map((m) => [m.name, m.id]));
      const modelId = (name: string) => {
        const id = models.get(name);
        if (!id) throw new Error(`Thiếu dòng máy "${name}" – hãy chạy pnpm db:migrate trước.`);
        return id;
      };
      const [d1, d2, d3] = await tx
        .insert(devices)
        .values([
          { customerId: c1.id, serialNumber: "DEMO-DB-0001", modelId: modelId("Dermablate Laser"), deliveryDate: "2023-05-25", softwareVersion: "4.2.1" },
          { customerId: c1.id, serialNumber: "DEMO-DB-0002", modelId: modelId("Dermablate Laser"), deliveryDate: "2022-08-23", softwareVersion: "3.9.0" },
          { customerId: c2.id, serialNumber: "DEMO-DLX-0003", modelId: modelId("Dermalux Flex MD"), deliveryDate: "2022-10-28", softwareVersion: "2.1.4" },
        ])
        .returning({ id: devices.id });
      await tx.insert(handpieces).values([
        { deviceId: d1.id, serialNumber: "DEMO-HP-01", name: "VarioSpot" },
        { deviceId: d2.id, serialNumber: "DEMO-HP-02", name: "Handpiece 2.5mm" },
      ]);

      const yy = new Date().getFullYear() % 100;
      const day = 86_400_000;
      const ago = (days: number) => new Date(Date.now() - days * day);
      await tx.insert(tickets).values([
        {
          id: yy * 10000 + 1,
          customerId: c1.id,
          deviceId: d2.id,
          type: "handpiece",
          handpieceSerial: "DEMO-HP-02",
          laserCounter: "1250340",
          installedSoftware: "3.9.0",
          errorDescription: "Tay cầm lỗi spotsize 5 & 6. Spotsize 1-2-3-4 bình thường.\nKhi chuyển sang spotsize 5 màn hình vẫn hiện \"4\"; spotsize 6 thì máy không nhận tay cầm.",
          state: "closed",
          stateChangedAt: ago(20),
          closedAt: ago(20),
          issueFixed: true,
          createdById: cust1,
          assignedToId: tech,
          createdAt: ago(30),
        },
        {
          id: yy * 10000 + 2,
          customerId: c1.id,
          deviceId: d1.id,
          type: "machine",
          laserCounter: "884120",
          installedSoftware: "4.2.1",
          errorDescription: "Báo lỗi 6209 khi khởi động, máy không vào được màn hình điều trị.",
          state: "waiting",
          stateChangedAt: ago(2),
          createdById: cust1,
          assignedToId: tech,
          createdAt: ago(5),
        },
        {
          id: yy * 10000 + 3,
          customerId: c2.id,
          deviceId: d3.id,
          type: "machine",
          laserCounter: null,
          personInjured: true,
          installedSoftware: "2.1.4",
          errorDescription: "Màn hình đen sau khi bật máy.",
          state: "requested",
          createdById: admin,
          createdAt: ago(1),
        },
      ]);
      await tx.insert(ticketEntries).values([
        { ticketId: yy * 10000 + 1, authorId: tech, fromSupport: true, body: "Chào anh/chị,\n\nLỗi này do cáp kết nối hoặc chính tay cầm. Vui lòng thử gắn tay cầm trực tiếp vào máy không qua cáp.", createdAt: ago(29) },
        { ticketId: yy * 10000 + 1, authorId: cust1, fromSupport: false, body: "Đã thử, gắn trực tiếp thì hoạt động bình thường.", createdAt: ago(28) },
        { ticketId: yy * 10000 + 2, authorId: tech, fromSupport: true, body: "Vui lòng gửi ảnh màn hình báo lỗi và phiên bản phần mềm hiện tại.", createdAt: ago(2) },
        { ticketId: yy * 10000 + 2, authorId: tech, fromSupport: true, kind: "state_change", fromState: "in_progress", toState: "waiting", createdAt: ago(2) },
      ]);
      await tx.insert(spareParts).values({
        ticketId: yy * 10000 + 1,
        partNumber: "CBL-0815",
        description: "Cáp kết nối tay cầm",
        quantity: 1,
        charged: false,
        snShipped: "C-22081",
        requestBack: true,
        received: true,
        snReceived: "C-22081",
        dateReceived: ago(22).toISOString().slice(0, 10),
      });
    });
    console.log("Đã tạo dữ liệu mẫu. Tài khoản: demo.admin / ktv.an / anhduong / hoasen – mật khẩu: demo1234");
  } finally {
    await pool.end();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
