import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/security/auth-guards";
import { verifyCsrfOrigin } from "@/lib/security/sanitize";
import { logAdminAction } from "@/services/admin-logger";
import { z } from "zod";

// POST /api/admin/products/[id]/duplicate
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
  }

  const adminDb = createAdminSupabaseClient();
  const { data: source } = await adminDb
    .from("products")
    .select("*, images:product_images(*), variants:product_variants(*)")
    .eq("id", id)
    .single();

  if (!source) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  const baseSlug = `${source.slug}-copy`;
  let slug = baseSlug;
  let attempt = 0;

  // Ensure unique slug
  while (true) {
    const { data: existing } = await adminDb
      .from("products")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (!existing) break;
    attempt++;
    slug = `${baseSlug}-${attempt}`;
  }

  const sku = `${source.sku}-COPY${attempt > 0 ? attempt : ""}`;

  const { images, variants, id: ignoredId, created_at: ignoredCreatedAt, updated_at: ignoredUpdatedAt, ...rest } = source;
  void ignoredId;
  void ignoredCreatedAt;
  void ignoredUpdatedAt;

  const { data: newProduct, error: createErr } = await adminDb
    .from("products")
    .insert({
      ...rest,
      slug,
      sku,
      name: `${source.name} (Copy)`,
      is_active: false,
      is_featured: false,
      sales_count: 0,
    })
    .select()
    .single();

  if (createErr || !newProduct) {
    return NextResponse.json({ error: "Failed to duplicate product" }, { status: 500 });
  }

  if (images?.length) {
    await adminDb.from("product_images").insert(
      images.map((img: { url: string; alt_text: string; sort_order: number }) => ({
        product_id: newProduct.id,
        url: img.url,
        alt_text: img.alt_text,
        sort_order: img.sort_order,
      }))
    );
  }

  if (variants?.length) {
    await adminDb.from("product_variants").insert(
      variants.map((v: { name: string; value: string; variant_type: string; price_adjustment: number; stock_quantity: number; sku_suffix: string; is_active: boolean }) => ({
        product_id: newProduct.id,
        name: v.name,
        value: v.value,
        variant_type: v.variant_type,
        price_adjustment: v.price_adjustment,
        stock_quantity: 0,
        sku_suffix: v.sku_suffix,
        is_active: v.is_active,
      }))
    );
  }

  await logAdminAction({
    adminId: session.userId,
    adminEmail: session.email,
    action: "DUPLICATE_PRODUCT",
    entityType: "product",
    entityId: newProduct.id,
    details: { sourceId: id, name: newProduct.name },
  });

  return NextResponse.json({ product: newProduct });
}
