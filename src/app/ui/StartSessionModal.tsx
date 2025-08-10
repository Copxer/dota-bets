"use client";

import { useState, useEffect } from "react";

export default function StartSessionModal({
	open,
	onClose,
	onConfirm,
}: {
	open: boolean;
	onClose: () => void;
	onConfirm: (name: string) => void | Promise<void>;
}) {
	const [name, setName] = useState("");

	useEffect(() => {
		if (open) setName("");
	}, [open]);

	if (!open) return null;

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center">
			<div className="absolute inset-0 bg-black/50" onClick={onClose} />
			<div className="relative w-full max-w-md rounded-2xl bg-white/10 p-6 text-white shadow-2xl backdrop-blur">
				<h2 className="mb-4 text-xl font-semibold">
					Iniciar nueva sección
				</h2>
				<p className="mb-4 text-white/80">
					Escribe el <b>tipo de reto</b> (por ejemplo: First Blood,
					Match Winner, Total Kills, etc.).
				</p>
				<input
					autoFocus
					className="input w-full"
					placeholder="Ej: First Blood (Map 1)"
					value={name}
					onChange={(e) => setName(e.target.value)}
				/>
				<div className="mt-6 flex justify-end gap-3">
					<button
						onClick={onClose}
						className="rounded-2xl bg-white/10 px-4 py-2"
					>
						Cancelar
					</button>
					<button
						onClick={() => name.trim() && onConfirm(name.trim())}
						className="btn-primary"
						disabled={!name.trim()}
					>
						Iniciar
					</button>
				</div>
				<p className="mt-3 text-xs text-white/70">
					Al iniciar, se exportarán a CSV las apuestas de la sección
					anterior.
				</p>
			</div>
		</div>
	);
}
