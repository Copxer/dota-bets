import { prisma } from "@/lib/prisma";
import BetsClient from "./ui/BetsClient";

export default async function Page() {
	const active = await prisma.betSession.findFirst({
		where: { isActive: true },
	});
	const bets = await prisma.bet.findMany({
		where: active ? { sessionId: active.id } : {},
		orderBy: { id: "desc" },
	});
	return <BetsClient initialBets={bets} initialSession={active ?? null} />;
}
