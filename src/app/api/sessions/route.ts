import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { promises as fs } from "fs";
import path from "path";

export const runtime = "nodejs"; // necesitamos FS
export const dynamic = "force-dynamic";

function formatPeruDateTime(d?: Date | string | null) {
	if (!d) return "";
	const dt = typeof d === "string" ? new Date(d) : d;
	return new Intl.DateTimeFormat("es-PE", {
		dateStyle: "short", // 9/8/25
		timeStyle: "short", // 9:26 p. m.
		timeZone: "America/Lima",
	}).format(dt);
}

function toCsvRow(cols: (string | number | null | undefined)[]) {
	return (
		cols
			.map((v) => {
				if (v == null) return "";
				const s = String(v);
				return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
			})
			.join(",") + "\n"
	);
}

async function exportBetsToCsv(
	fileName: string,
	bets: any[],
	session?: { id: number; name: string; createdAt: Date }
) {
	const exportsDir = path.join(process.cwd(), "public", "exports");
	await fs.mkdir(exportsDir, { recursive: true });
	const filePath = path.join(exportsDir, fileName);

	// encabezado + (opcional) info de la sección
	let csv = "";
	if (session) {
		csv += toCsvRow(["Sección", session.name]);
		csv += toCsvRow(["Creada", formatPeruDateTime(session.createdAt)]);
		csv += "\n";
	}

	csv += toCsvRow([
		"Fecha",
		"Cliente",
		"Reto",
		"Elección",
		"Apuesta (PEN)",
		"Rate (Cuota)",
		"Resultado",
		"Pago Cliente (PEN)",
		"Ganancia Casa (PEN)",
	]);

	// acumuladores de totales
	let totalApuestas = 0;
	let totalPagado = 0;
	let gananciaNeta = 0;
	let casaGano = 0;
	let casaPerdio = 0;

	for (const b of bets) {
		const pago = b.resultado === "GANADA" ? b.apuesta * b.rate : 0;
		const gan = b.apuesta - pago;

		totalApuestas += b.apuesta;
		totalPagado += pago;
		gananciaNeta += gan;
		casaGano += Math.max(gan, 0);
		casaPerdio += Math.max(-gan, 0);

		const fechaStr = formatPeruDateTime(
			(b as any).createdAt ?? (b as any).fecha
		);
		csv += toCsvRow([
			fechaStr,
			b.cliente,
			b.reto,
			b.eleccion ?? "",
			b.apuesta.toFixed(2),
			b.rate.toFixed(2),
			b.resultado,
			pago.toFixed(2),
			gan.toFixed(2),
		]);
	}

	// bloque de resumen (lo que pediste)
	csv += "\n";
	csv += "Resumen de la sección\n";
	csv += toCsvRow(["Métrica", "Valor (PEN)"]);
	csv += toCsvRow(["Total Apuestas", totalApuestas.toFixed(2)]);
	csv += toCsvRow(["Pagado a Clientes", totalPagado.toFixed(2)]);
	csv += toCsvRow(["Ganancia Neta", gananciaNeta.toFixed(2)]);
	csv += toCsvRow(["Casa Ganó", casaGano.toFixed(2)]);
	csv += toCsvRow(["Casa Perdió", casaPerdio.toFixed(2)]);

	await fs.writeFile(filePath, csv, "utf8");
	return `/exports/${fileName}`;
}

// GET: devuelve la sección activa (o null)
export async function GET() {
	const active = await prisma.betSession.findFirst({
		where: { isActive: true },
	});
	return NextResponse.json(active ?? null, {
		headers: { "Cache-Control": "no-store" },
	});
}

// POST: inicia una nueva sección, exporta la anterior a CSV
export async function POST(req: Request) {
	try {
		const { name } = await req.json();
		if (!name || typeof name !== "string") {
			return NextResponse.json(
				{ error: "Tipo de reto requerido" },
				{ status: 400 }
			);
		}

		let exportUrl: string | null = null;

		// Si hay una activa, exporta sus apuestas y ciérrala
		const active = await prisma.betSession.findFirst({
			where: { isActive: true },
		});
		if (active) {
			const prevBets = await prisma.bet.findMany({
				where: { sessionId: active.id },
				orderBy: { id: "asc" },
			});
			if (prevBets.length > 0) {
				exportUrl = await exportBetsToCsv(
					`session-${active.id}-${Date.now()}.csv`,
					prevBets,
					{
						id: active.id,
						name: active.name,
						createdAt: active.createdAt,
					}
				);
			}
			await prisma.betSession.update({
				where: { id: active.id },
				data: { isActive: false, closedAt: new Date() },
			});
		} else {
			// Primer arranque: exporta las apuestas “huérfanas” (sin sesión) si existieran
			const orphan = await prisma.bet.findMany({
				where: { sessionId: null },
				orderBy: { id: "asc" },
			});
			if (orphan.length > 0) {
				exportUrl = await exportBetsToCsv(
					`session-${active.id}-${Date.now()}.csv`,
					prevBets,
					{
						id: active.id,
						name: active.name,
						createdAt: active.createdAt,
					}
				);
			}
		}

		// Crea la nueva activa
		const session = await prisma.betSession.create({
			data: { name, isActive: true },
		});
		return NextResponse.json({ session, exportUrl }, { status: 201 });
	} catch (e) {
		return NextResponse.json(
			{ error: "No se pudo iniciar la sección" },
			{ status: 500 }
		);
	}
}
