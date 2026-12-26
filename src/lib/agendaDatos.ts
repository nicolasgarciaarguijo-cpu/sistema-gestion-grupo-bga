import { supabase } from "./supabase";
import type { Anotacion, AnotacionForm } from "../domain/agenda";

const TABLA = "agenda_anotaciones";
const CAMPOS = "id, company, fecha, titulo, detalle, hecha, autor, created_at";

export async function leerAgenda(): Promise<Anotacion[]> {
  const { data, error } = await supabase.from(TABLA).select(CAMPOS).order("fecha").limit(1000);
  if (error) throw error;
  return (data || []) as Anotacion[];
}
// La base devuelve lo que escribio: si no volvio nada, no se guardo (permiso o borrada por otro).
const confirmar = ({ data, error }: { data: unknown[] | null; error: any }) => {
  if (error) throw error;
  if (!data?.length) throw new Error("La base no aceptó el cambio.");
};
export async function guardarAnotacion(f: AnotacionForm, autor: string): Promise<void> {
  const datos = { company: f.company, fecha: f.fecha, titulo: f.titulo.trim(), detalle: f.detalle.trim() };
  confirmar(
    f.id
      ? await supabase.from(TABLA).update({ ...datos, updated_at: new Date().toISOString() }).eq("id", f.id).select("id")
      : await supabase.from(TABLA).insert({ ...datos, autor }).select("id")
  );
}
export async function marcarAnotacion(id: string, hecha: boolean): Promise<void> {
  confirmar(await supabase.from(TABLA).update({ hecha, updated_at: new Date().toISOString() }).eq("id", id).select("id"));
}
export async function borrarAnotacion(id: string): Promise<void> {
  confirmar(await supabase.from(TABLA).delete().eq("id", id).select("id"));
}
