// app/layout.tsx
import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
	title: "Dota2 Bets — PEN",
	description: "Gestión de apuestas en Soles peruanos",
};

export default function RootLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<html lang="es">
			<body className="min-h-screen bg-gradient-to-b from-indigo-900 via-indigo-700 to-sky-500 text-white">
				<div className="mx-auto max-w-6xl px-4 py-8">
					<header className="mb-8">
						<h1 className="text-3xl font-bold tracking-tight">
							Dota2 Bets{" "}
							<span className="opacity-80">— PEN (S/)</span>
						</h1>
						<p className="text-white/80">
							Registra apuestas, marca resultados y mira el
							balance al instante.
						</p>
					</header>
					{children}
				</div>
			</body>
		</html>
	);
}
