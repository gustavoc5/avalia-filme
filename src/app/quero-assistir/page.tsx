import { WishlistPage } from "@/components/WishlistPage";
import { sql } from "@/lib/db";
import type { WishlistRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function QueroAssistirRoute() {
  const items = await sql<WishlistRow>(
    `select * from wishlist order by created_at desc limit 200`,
  );

  return (
    <WishlistPage
      items={items.map((row) => ({
        ...row,
        created_at: String(row.created_at),
      }))}
    />
  );
}
