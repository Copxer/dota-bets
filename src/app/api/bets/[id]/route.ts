// app/api/bets/[id]/route.ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { Resultado } from "@prisma/client";

export async function PATCH(
	_request: Request,
	{ params }: { params: { id: string } }
) {
	try {
		const search = new URL(_request.url);
		const r = (search.searchParams.get("resultado") || "").toUpperCase();

		if (!["GANADA", "PERDIDA", "PENDIENTE"].includes(r)) {
			return NextResponse.json(
				{ error: "resultado inválido" },
				{ status: 400 }
			);
		}

		const bet = await prisma.bet.update({
			where: { id: Number(params.id) },
			data: { resultado: r as Resultado },
		});

		return NextResponse.json(bet);
	} catch (e) {
		return NextResponse.json(
			{ error: "No se pudo actualizar" },
			{ status: 500 }
		);
	}
}
