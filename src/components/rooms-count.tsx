import { NavCount } from "@/components/nav-count";
import { getMyRooms } from "@/lib/rooms";

async function countMyRooms(): Promise<number> {
  try {
    return (await getMyRooms()).length;
  } catch {
    // No database (or it's down): just no count, never a broken header.
    return 0;
  }
}

// How many open rooms you're in, on the "Vote together" nav item, so there's a way back to them.
// Server-rendered behind <Suspense> in the layout, like the services count.
export async function RoomsCount() {
  const count = await countMyRooms();
  return count > 0 ? <NavCount count={count} label={count === 1 ? "open vote" : "open votes"} /> : null;
}
