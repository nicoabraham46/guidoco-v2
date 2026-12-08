import Link from "next/link";
import { redirect } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/supabase-admin";
import ProductForm from "@/components/admin/ProductForm";
import { isAdmin } from "@/lib/admin-guard";

export const dynamic = "force-dynamic";

export default async function AdminNewPage() {
  if (!(await isAdmin())) redirect("/admin/login");

  async function createProduct(formData: FormData) {
    "use server";

    if (!(await isAdmin())) redirect("/admin/login");

    const title = formData.get("title") as string;
    const slug = formData.get("slug") as string;
    const price = parseFloat(formData.get("price") as string);
    const stockRaw = formData.get("stock") as string;
    const stock = parseInt(stockRaw, 10);
    if (!Number.isFinite(stock) || stock < 0) {
      throw new Error("Stock inválido: debe ser un número entero mayor o igual a 0");
    }
    const weight_grams = parseInt(formData.get("weight_grams") as string, 10);
    const height_cm = parseInt(formData.get("height_cm") as string, 10);
    const width_cm = parseInt(formData.get("width_cm") as string, 10);
    const length_cm = parseInt(formData.get("length_cm") as string, 10);
    if (
      !Number.isFinite(weight_grams) || weight_grams < 1 ||
      !Number.isFinite(height_cm) || height_cm < 1 ||
      !Number.isFinite(width_cm) || width_cm < 1 ||
      !Number.isFinite(length_cm) || length_cm < 1
    ) {
      throw new Error("Peso y dimensiones deben ser números enteros mayores a 0");
    }
    const description = formData.get("description") as string;
    const category = formData.get("category") as string | null;
    const rarity = formData.get("rarity") as string | null;
    const set_name = formData.get("set_name") as string | null;
    const pokemon_type = formData.get("pokemon_type") as string | null;
    const year = formData.get("year") ? parseInt(formData.get("year") as string, 10) : null;

    const { error } = await getSupabaseAdmin().from("products").insert({
      title,
      slug,
      price,
      stock,
      weight_grams,
      height_cm,
      width_cm,
      length_cm,
      description: description || null,
      category: category || null,
      rarity: rarity || null,
      set_name: set_name || null,
      pokemon_type: pokemon_type || null,
      year: year || null,
    });

    if (error) throw new Error(error.message);

    // Obtener el ID del producto recién creado para redirigir a edición (donde puede subir imágenes)
    const { data: newProduct } = await getSupabaseAdmin()
      .from("products")
      .select("id")
      .eq("slug", slug)
      .single();

    if (newProduct) {
      redirect(`/admin/${newProduct.id}`);
    } else {
      redirect("/admin");
    }
  }

  return (
    <main style={{ backgroundColor: "#f5f5f5", minHeight: "100vh", padding: "40px 24px" }}>
      <div style={{ maxWidth: 800, margin: "0 auto" }}>

        <Link
          href="/admin"
          style={{ fontSize: 13, color: "#888", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 4, marginBottom: 24 }}
        >
          ← Volver a admin
        </Link>

        <div style={{ display: "flex", alignItems: "flex-start", gap: 14, marginBottom: 32 }}>
          <div style={{ width: 4, height: 42, backgroundColor: "#C0392B", borderRadius: 2, flexShrink: 0, marginTop: 2 }} />
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 700, color: "#1a1a1a", lineHeight: 1.2 }}>Crear producto</h1>
            <p style={{ fontSize: 12, color: "#aaa", marginTop: 4 }}>Completá los datos para agregar un nuevo producto</p>
          </div>
        </div>

        <ProductForm action={createProduct} submitLabel="Crear producto" />

        <div style={{
          marginTop: 16,
          padding: "14px 20px",
          backgroundColor: "#fffbeb",
          border: "1px solid #fde68a",
          borderRadius: 10,
          fontSize: 13,
          color: "#92400e",
          lineHeight: 1.5,
        }}>
          💡 Después de crear el producto, vas a poder subir las imágenes en la página de edición.
        </div>

      </div>
    </main>
  );
}
