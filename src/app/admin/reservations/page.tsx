import { redirect } from "next/navigation";

// Las reservas las gestionan las casas, no Curato (Natalia, 2026-12-12): la
// página sale del admin. La dirección sigue viva porque algunos correos antiguos
// enlazan aquí; lleva al resumen.
export default function AdminReservationsPage() {
  redirect("/admin/overview");
}
