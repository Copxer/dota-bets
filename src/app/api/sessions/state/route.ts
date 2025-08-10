import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(req: Request) {
	try {
		const { estado } = await req.json();
		const EST = String(estado || "").toUpperCase(); // 'GANADO' | 'PERDIDO' | 'PENDIENTE'

		if (!["GANADO", "PERDIDO", "PENDIENTE"].includes(EST)) {
			return NextResponse.json(
				{ error: "estado inválido" },
				{ status: 400 }
			);
		}

		const active = await prisma.betSession.findFirst({
			where: { isActive: true },
		});
		if (!active) {
			return NextResponse.json(
				{ error: "no hay sección activa" },
				{ status: 404 }
			);
		}

		// Ejecuta todo en transacción
		await prisma.$transaction(async (tx) => {
			await tx.betSession.update({
				where: { id: active.id },
				data: { estado: EST as any },
			});

			if (EST === "PENDIENTE") {
				await tx.bet.updateMany({
					where: { sessionId: active.id },
					data: { resultado: "PENDIENTE" },
				});
				return;
			}

			if (EST === "GANADO") {
				await tx.bet.updateMany({
					where: { sessionId: active.id, eleccion: "GANADA" },
					data: { resultado: "GANADA" },
				});
				await tx.bet.updateMany({
					where: { sessionId: active.id, eleccion: "PERDIDA" },
					data: { resultado: "PERDIDA" },
				});
				await tx.bet.updateMany({
					where: { sessionId: active.id, eleccion: null }, // apuestas sin elección explícita
					data: { resultado: "PERDIDA" },
				});
			} else if (EST === "PERDIDO") {
				await tx.bet.updateMany({
					where: { sessionId: active.id, eleccion: "PERDIDA" },
					data: { resultado: "GANADA" },
				});
				await tx.bet.updateMany({
					where: { sessionId: active.id, eleccion: "GANADA" },
					data: { resultado: "PERDIDA" },
				});
				await tx.bet.updateMany({
					where: { sessionId: active.id, eleccion: null },
					data: { resultado: "PERDIDA" },
				});
			}
		});

		const updated = await prisma.betSession.findUnique({
			where: { id: active.id },
		});
		return NextResponse.json(updated);
	} catch (e: any) {
		// Devuelve el mensaje real para que lo veas en el tab "Network > Response"
		return NextResponse.json(
			{ error: e?.message || "no se pudo actualizar el estado" },
			{ status: 500 }
		);
	}
}
