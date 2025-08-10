import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Resultado, Eleccion } from "@prisma/client";

export async function GET() {
	const active = await prisma.betSession.findFirst({
		where: { isActive: true },
	});
	const where = active ? { sessionId: active.id } : {};
	const bets = await prisma.bet.findMany({ where, orderBy: { id: "desc" } });
	return NextResponse.json(bets, {
		headers: { "Cache-Control": "no-store" },
	});
}

export async function POST(request: Request) {
	try {
		const body = await request.json();
		const { fecha, reto, apuesta, rate, eleccion } = body;

		if (!reto || !apuesta || !rate) {
			return NextResponse.json(
				{ error: "Faltan campos requeridos" },
				{ status: 400 }
			);
		}

		// sección activa (puede ser null)
		const active = await prisma.betSession.findFirst({
			where: { isActive: true },
		});

		// Cuenta apuestas de la sección activa para generar "Apuesta #n"
		const count = await prisma.bet.count({
			where: active ? { sessionId: active.id } : { sessionId: null },
		});
		const autoCliente = `Apuesta # ${count + 1}`;

		const bet = await prisma.bet.create({
			data: {
				fecha: fecha ? new Date(fecha) : new Date(),
				cliente: autoCliente, // <-- generado
				reto,
				apuesta: Number(apuesta),
				rate: Number(rate),
				eleccion: (eleccion?.toUpperCase?.() ?? "GANADA") as any,
				resultado: "PENDIENTE",
				sessionId: active?.id ?? null,
			},
		});

		return NextResponse.json(bet, { status: 201 });
	} catch (e) {
		return NextResponse.json(
			{ error: "Error creando apuesta" },
			{ status: 500 }
		);
	}
}
