import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { requireAdmin } from "@/lib/security/auth-guards";
import { productSchema } from "@/lib/validations/schemas";
import { logAdminAction } from "@/services/admin-logger";
import { sanitizeText, verifyCsrfOrigin } from "@/lib/security/sanitize";
import { z } from "zod";

type Params = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Params) {
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
  }

  const adminDb = createAdminSupabaseClient();
  const { data: product, error } = await adminDb
    .from("products")
    .select(`
      *,
      category:categories!products_category_id_fkey(id, name, slug),
      subcategory:categories!products_subcategory_id_fkey(id, name, slug),
      images:product_images(id, url, alt_text, sort_order),
      variants:product_variants(id, name, value, variant_type, price_adjustment, stock_quantity, sku_suffix, is_active)
    `)
    .eq("id", id)
    .single();

  if (error || !product) {
    return NextResponse.json({ error: "Product not found" }, { status: 404 });
  }

  return NextResponse.json({ product });
}

export async function PUT(request: Request, { params }: Params) {
  if (!verifyCsrfOrigin(request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
  }

  try {
    const body = await request.json();
    const parsed = productSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid product data" },
        { status: 400 }
      );
    }

    const { images, variants, ...productData } = parsed.data;
    const adminDb = createAdminSupabaseClient();

    // Update product core fields
    const { error: updateErr } = await adminDb
      .from("products")
      .update({
        ...productData,
        name: sanitizeText(productData.name),
        description: sanitizeText(productData.description ?? ""),
        slug: sanitizeText(productData.slug),
        sku: sanitizeText(productData.sku),
        sale_price: productData.sale_price ?? null,
        category_id: productData.category_id ?? null,
        subcategory_id: productData.subcategory_id ?? null,
      })
      .eq("id", id);

    if (updateErr) {
      if (updateErr.code === "23505") {
        return NextResponse.json({ error: "Slug or SKU already exists" }, { status: 400 });
      }
      return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
    }

    // Replace images (delete old, insert new)
    await adminDb.from("product_images").delete().eq("product_id", id);
    if (images.length > 0) {
      await adminDb.from("product_images").insert(
        images.map((img, idx) => ({
          product_id: id,
          url: img.url,
          alt_text: sanitizeText(img.alt_text ?? ""),
          sort_order: img.sort_order ?? idx,
        }))
      );
    }

    // Replace variants — keep existing IDs to preserve FK references in order_items
    // For variants that have an id, upsert; for new ones, insert; remove deleted ones
    const incomingVariantIds = variants.filter((v) => v.id).map((v) => v.id!);
    if (incomingVariantIds.length > 0) {
      await adminDb
        .from("product_variants")
        .update({ is_active: false })
        .eq("product_id", id)
        .not("id", "in", `(${incomingVariantIds.join(",")})`);
    } else {
      await adminDb
        .from("product_variants")
        .update({ is_active: false })
        .eq("product_id", id);
    }

    for (const v of variants) {
      if (v.id) {
        await adminDb
          .from("product_variants")
          .update({
            name: sanitizeText(v.name),
            value: sanitizeText(v.value),
            variant_type: v.variant_type,
            price_adjustment: v.price_adjustment ?? 0,
            stock_quantity: v.stock_quantity,
            sku_suffix: sanitizeText(v.sku_suffix ?? ""),
            is_active: v.is_active ?? true,
          })
          .eq("id", v.id)
          .eq("product_id", id);
      } else {
        await adminDb.from("product_variants").insert({
          product_id: id,
          name: sanitizeText(v.name),
          value: sanitizeText(v.value),
          variant_type: v.variant_type,
          price_adjustment: v.price_adjustment ?? 0,
          stock_quantity: v.stock_quantity,
          sku_suffix: sanitizeText(v.sku_suffix ?? ""),
          is_active: v.is_active ?? true,
        });
      }
    }

    await logAdminAction({
      adminId: session.userId,
      adminEmail: session.email,
      action: "UPDATE_PRODUCT",
      entityType: "product",
      entityId: id,
      details: { name: productData.name },
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Admin Products PUT]", err);
    return NextResponse.json({ error: "Failed to update product" }, { status: 500 });
  }
}

// Soft-delete (archive)
export async function DELETE(_request: Request, { params }: Params) {
  if (!verifyCsrfOrigin(_request)) {
    return NextResponse.json({ error: "Invalid origin" }, { status: 403 });
  }
  const { error: authErr, session } = await requireAdmin();
  if (authErr || !session) return authErr;

  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
  }

  const adminDb = createAdminSupabaseClient();
  const { error } = await adminDb
    .from("products")
    .update({ is_archived: true, is_active: false })
    .eq("id", id);

  if (error) {
    return NextResponse.json({ error: "Failed to archive product" }, { status: 500 });
  }

  await logAdminAction({
    adminId: session.userId,
    adminEmail: session.email,
    action: "ARCHIVE_PRODUCT",
    entityType: "product",
    entityId: id,
  });

  return NextResponse.json({ ok: true });
}
