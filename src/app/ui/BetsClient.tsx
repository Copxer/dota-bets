"use client";

import { useMemo, useState } from "react";
import type { Bet, BetSession } from "@prisma/client";
import StartSessionModal from "./StartSessionModal";

type Props = { initialBets: Bet[]; initialSession: BetSession | null };

const PEN = (v: number) =>
	new Intl.NumberFormat("es-PE", {
		style: "currency",
		currency: "PEN",
		maximumFractionDigits: 2,
	}).format(v);

function formatPeruDateTime(d?: Date | string | null) {
	if (!d) return "—";
	const dt = typeof d === "string" ? new Date(d) : d;
	return new Intl.DateTimeFormat("es-PE", {
		dateStyle: "short", // 9/8/2025
		timeStyle: "short", // 8:57 p. m.
		timeZone: "America/Lima",
	}).format(dt);
}

export default function BetsClient({ initialBets, initialSession }: Props) {
	const [bets, setBets] = useState<Bet[]>(initialBets);
	const [loading, setLoading] = useState(false);
	const [session, setSession] = useState<BetSession | null>(initialSession);
	const [modalOpen, setModalOpen] = useState(false);
	const [lastCsvUrl, setLastCsvUrl] = useState<string | null>(null);

	async function refresh() {
		const res = await fetch("/api/bets", { cache: "no-store" });
		setBets(await res.json());
		const sres = await fetch("/api/sessions", { cache: "no-store" });
		setSession(await sres.json());
	}

	async function addBet(formData: FormData) {
		setLoading(true);
		try {
			const payload = {
				fecha: (formData.get("fecha") as string) || undefined,
				cliente: formData.get("cliente"),
				reto: formData.get("reto"),
				apuesta: Number(formData.get("apuesta")),
				rate: Number(formData.get("rate")),
				eleccion: (formData.get("eleccion") as string) || "GANADA",
			};
			await fetch("/api/bets", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});
			await refresh();
		} finally {
			setLoading(false);
		}
	}

	async function startSession(name: string) {
		setLoading(true);
		try {
			const res = await fetch("/api/sessions", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ name }),
			});
			const data = await res.json();
			setSession(data.session);
			setLastCsvUrl(data.exportUrl ?? null);
			await refresh();
		} finally {
			setLoading(false);
		}
	}

	async function setEstado(estado: "GANADO" | "PERDIDO") {
		setLoading(true);
		try {
			await fetch("/api/sessions/state", {
				method: "PATCH",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ estado }),
			});
			await refresh(); // bets se recargan ya resueltas
		} finally {
			setLoading(false);
		}
	}

	const resumen = useMemo(() => {
		let totalApuesta = 0,
			totalPago = 0,
			gananciaNeta = 0,
			casaGana = 0,
			casaPierde = 0;
		for (const b of bets) {
			const pago = b.resultado === "GANADA" ? b.apuesta * b.rate : 0;
			const ganancia = b.apuesta - pago;
			totalApuesta += b.apuesta;
			totalPago += pago;
			gananciaNeta += ganancia;
			casaGana += Math.max(ganancia, 0);
			casaPierde += Math.max(-ganancia, 0);
		}
		return { totalApuesta, totalPago, gananciaNeta, casaGana, casaPierde };
	}, [bets]);

	const estado = (session?.estado ?? "PENDIENTE") as
		| "PENDIENTE"
		| "GANADO"
		| "PERDIDO";

	return (
		<div className="space-y-8">
			{/* Header: sección + Estado del reto */}
			<div className="flex items-center justify-between">
				<div>
					<h1 className="text-3xl font-bold tracking-tight">
						Dota2 Bets{" "}
						<span className="opacity-80">— PEN (S/)</span>
					</h1>
					<p className="text-white/80">
						Sección activa:{" "}
						<b>{session?.name ?? "— (sin sección)"}</b>
						{session?.createdAt && (
							<span className="ml-2 opacity-90">
								• creada:{" "}
								{formatPeruDateTime(session.createdAt as any)}
							</span>
						)}
					</p>
					{lastCsvUrl && (
						<p className="mt-1 text-sm">
							Apuestas anteriores exportadas:{" "}
							<a
								className="underline"
								href={lastCsvUrl}
								target="_blank"
							>
								descargar CSV
							</a>
						</p>
					)}
				</div>

				<div className="flex items-center gap-3">
					{/* Estado del reto */}
					<div className="rounded-full bg-white/10 px-2 py-1">
						<span className="mr-2 text-sm text-white/80">
							Estado del reto:
						</span>
						<button
							onClick={() => setEstado("GANADO")}
							disabled={loading}
							className={`rounded-full px-3 py-1 text-sm font-semibold transition
                ${
					estado === "GANADO"
						? "bg-emerald-500/90 text-white"
						: "bg-white/10 text-white/80 hover:bg-white/20"
				}`}
						>
							Ganado
						</button>
						<button
							onClick={() => setEstado("PERDIDO")}
							disabled={loading}
							className={`ml-2 rounded-full px-3 py-1 text-sm font-semibold transition
                ${
					estado === "PERDIDO"
						? "bg-rose-500/90 text-white"
						: "bg-white/10 text-white/80 hover:bg-white/20"
				}`}
						>
							Perdido
						</button>
					</div>

					<button
						className="btn-primary"
						onClick={() => setModalOpen(true)}
						disabled={loading}
					>
						Iniciar sección
					</button>
				</div>
			</div>

			{/* Resumen */}
			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
				<Card
					title="Total Apuestas"
					value={PEN(resumen.totalApuesta)}
				/>
				<Card
					title="Pagado a Clientes"
					value={PEN(resumen.totalPago)}
				/>
				<Card title="Ganancia Neta" value={PEN(resumen.gananciaNeta)} />
				<Card title="Casa Ganó" value={PEN(resumen.casaGana)} />
				<Card title="Casa Perdió" value={PEN(resumen.casaPierde)} />
			</div>

			{/* Form (reto prellenado con nombre de sección) */}
			<Form
				key={`session-${session?.id ?? "none"}`}
				onSubmit={addBet}
				loading={loading}
				sessionName={session?.name ?? ""}
				nextLabel={`Apuesta # ${bets.length + 1}`} // <-- nuevo
			/>

			{/* Tabla */}
			<Table bets={bets} />

			{/* Modal nueva sección */}
			<StartSessionModal
				open={modalOpen}
				onClose={() => setModalOpen(false)}
				onConfirm={async (name) => {
					await startSession(name);
					setModalOpen(false);
				}}
			/>
		</div>
	);
}

function Card({ title, value }: { title: string; value: string }) {
	return (
		<div className="card">
			<p className="text-sm text-white/70">{title}</p>
			<p className="mt-1 text-2xl font-semibold">{value}</p>
		</div>
	);
}

/* -------- FORM -------- */
function Form({
	onSubmit,
	loading,
	sessionName,
	nextLabel,
}: {
	onSubmit: (fd: FormData) => void;
	loading: boolean;
	sessionName: string;
	nextLabel: string; // "Apuesta # n"
}) {
	return (
		<form
			className="card p-6"
			onSubmit={async (e) => {
				e.preventDefault();
				const form = e.currentTarget as HTMLFormElement;
				const fd = new FormData(form);
				await onSubmit(fd); // el padre hace refresh() => nextLabel se actualiza solo

				// limpiar Apuesta/Rate y volver a "Gana"; mantener el reto (sección)
				(form.elements.namedItem("apuesta") as HTMLInputElement).value =
					"";
				(form.elements.namedItem("rate") as HTMLInputElement).value =
					"";
				(
					form.querySelector(
						'input[name="eleccion"][value="GANADA"]'
					) as HTMLInputElement
				).checked = true;
			}}
		>
			<h2 className="mb-4 text-xl font-semibold">Nueva Apuesta</h2>

			{/* Fecha oculta (el backend usa now() igualmente) */}
			<input type="hidden" name="fecha" />

			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
				{/* Cliente autogenerado y no editable */}
				<div className="flex flex-col">
					<label className="mb-1 text-sm text-white/80">
						Cliente
					</label>
					<input
						name="cliente"
						className="input opacity-75"
						value={nextLabel}
						readOnly
					/>
				</div>

				<div className="flex flex-col lg:col-span-2">
					<label className="mb-1 text-sm text-white/80">Reto</label>
					<input
						name="reto"
						required
						defaultValue={sessionName}
						placeholder={sessionName || "Tipo de reto"}
						className="input"
					/>
				</div>

				<div className="flex flex-col">
					<label className="mb-1 text-sm text-white/80">
						Apuesta (S/)
					</label>
					<input
						name="apuesta"
						required
						type="number"
						min="0"
						step="0.01"
						className="input"
					/>
				</div>

				<div className="flex flex-col">
					<label className="mb-1 text-sm text-white/80">
						Rate (Cuota)
					</label>
					<input
						name="rate"
						required
						type="number"
						min="1"
						step="0.01"
						className="input"
					/>
				</div>

				{/* Elección: Gana / Pierde */}
				<div className="flex items-end lg:col-span-2">
					<fieldset className="flex gap-3">
						<legend className="sr-only">Elección</legend>

						<label className="relative">
							<input
								type="radio"
								name="eleccion"
								value="GANADA"
								defaultChecked
								className="peer sr-only"
							/>
							<span
								className="block rounded-full px-4 py-2 border border-white/20 bg-white/10 text-white/80
                               peer-checked:bg-emerald-500/90 peer-checked:text-white peer-checked:border-emerald-400"
							>
								Gana
							</span>
						</label>

						<label className="relative">
							<input
								type="radio"
								name="eleccion"
								value="PERDIDA"
								className="peer sr-only"
							/>
							<span
								className="block rounded-full px-4 py-2 border border-white/20 bg-white/10 text-white/80
                               peer-checked:bg-rose-500/90 peer-checked:text-white peer-checked:border-rose-400"
							>
								Pierde
							</span>
						</label>
					</fieldset>
				</div>
			</div>

			<div className="mt-4 flex gap-3">
				<button
					disabled={loading}
					type="submit"
					className="btn-primary"
				>
					{loading ? "Guardando…" : "Agregar"}
				</button>
			</div>
		</form>
	);
}

/* -------- TABLE -------- */
function Table({ bets }: { bets: Bet[] }) {
	const PEN = (v: number) =>
		new Intl.NumberFormat("es-PE", {
			style: "currency",
			currency: "PEN",
			maximumFractionDigits: 2,
		}).format(v);

	return (
		<div className="card overflow-x-auto">
			<table className="min-w-full text-sm">
				<thead>
					<tr className="text-left text-white/80">
						<th className="px-4 py-3">Fecha</th>
						<th className="px-4 py-3">Cliente</th>
						<th className="px-4 py-3">Reto</th>
						<th className="px-4 py-3">Elección</th>
						<th className="px-4 py-3">Apuesta (PEN)</th>
						<th className="px-4 py-3">Rate</th>
						<th className="px-4 py-3">Resultado</th>
						<th className="px-4 py-3">Pago Cliente</th>
						<th className="px-4 py-3">Ganancia Casa</th>
					</tr>
				</thead>
				<tbody>
					{bets.map((b) => {
						const pago =
							b.resultado === "GANADA" ? b.apuesta * b.rate : 0;
						const ganancia = b.apuesta - pago;
						return (
							<tr key={b.id} className="border-t border-white/10">
								<td className="px-4 py-3 whitespace-nowrap">
									{formatPeruDateTime((b as any).createdAt)}
								</td>
								<td className="px-4 py-3">{b.cliente}</td>
								<td className="px-4 py-3">{b.reto}</td>
								<td className="px-4 py-3">
									<span
										className={`badge ${
											b.eleccion === "GANADA"
												? "bg-emerald-500/70"
												: "bg-rose-500/70"
										}`}
									>
										{b.eleccion ?? "—"}
									</span>
								</td>
								<td className="px-4 py-3">{PEN(b.apuesta)}</td>
								<td className="px-4 py-3">
									{b.rate.toFixed(2)}
								</td>
								<td className="px-4 py-3">
									<span
										className={`badge ${
											b.resultado === "GANADA"
												? "bg-emerald-500/80"
												: b.resultado === "PERDIDA"
												? "bg-rose-500/80"
												: "bg-slate-500/70"
										}`}
									>
										{b.resultado}
									</span>
								</td>
								<td className="px-4 py-3">{PEN(pago)}</td>
								<td className="px-4 py-3">
									<span
										className={
											ganancia < 0
												? "text-rose-200"
												: "text-emerald-200"
										}
									>
										{PEN(ganancia)}
									</span>
								</td>
							</tr>
						);
					})}
					{bets.length === 0 && (
						<tr>
							<td
								colSpan={9}
								className="px-4 py-6 text-center text-white/70"
							>
								No hay apuestas aún.
							</td>
						</tr>
					)}
				</tbody>
			</table>
		</div>
	);
}
