import { createClient } from "@supabase/supabase-js";

const confirmation = process.env.CONFIRM_RESET;
if (confirmation !== "YES_RESET_STORE_DATA") {
  console.error(
    "Refusing to reset the live store. Set CONFIRM_RESET=YES_RESET_STORE_DATA to proceed."
  );
  process.exit(1);
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceRoleKey) {
  console.error("Missing Supabase server environment variables.");
  process.exit(1);
}

const supabase = createClient(url, serviceRoleKey, {
  auth: {
    autoRefreshToken: false,
    persistSession: false,
  },
});

const dependentTableOrder = [
  "order_stock_restorations",
  "order_items",
  "orders",
  "reviews",
  "cart_items",
  "carts",
  "wishlists",
  "addresses",
  "coupons",
  "product_variants",
  "product_images",
  "products",
  "contact_messages",
  "banners",
  "email_logs",
  "admin_activity_logs",
  "newsletter_subscribers",
  "categories",
];

async function deleteAllRows(tableName) {
  if (tableName === "order_stock_restorations") {
    const { error } = await supabase
      .from(tableName)
      .delete()
      .neq("order_id", "00000000-0000-0000-0000-000000000000");
    if (error && error.code !== "PGRST205") {
      throw new Error(`Failed to clear ${tableName}: ${error.message}`);
    }
    return;
  }

  const { error } = await supabase
    .from(tableName)
    .delete()
    .neq("id", "00000000-0000-0000-0000-000000000000");

  if (error && error.code !== "PGRST205") {
    throw new Error(`Failed to clear ${tableName}: ${error.message}`);
  }
}

try {
  for (const tableName of dependentTableOrder) {
    await deleteAllRows(tableName);
  }

  const { data: storedFiles } = await supabase.storage
    .from("product-images")
    .list("products", { limit: 1000 });

  if (storedFiles && storedFiles.length > 0) {
    await supabase.storage
      .from("product-images")
      .remove(storedFiles.map((file) => `products/${file.name}`));
  }

  const { error: settingsError } = await supabase
    .from("site_settings")
    .upsert(
      {
        id: 1,
        store_name: "AK Store",
        tagline: "Elegance in Every Shade & Shimmer",
        logo_url: "",
        contact_email: "",
        contact_phone: "",
        address: "",
        currency_symbol: "Rs.",
        shipping_fee: 200,
        free_shipping_threshold: 3000,
      },
      { onConflict: "id" }
    );

  if (settingsError) {
    throw new Error(`Failed to reset site settings: ${settingsError.message}`);
  }

  console.log("Store data reset completed. Customer/admin authentication accounts were preserved.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Store reset failed.");
  process.exit(1);
}
