import { NextResponse } from "next/server";
import connectDB from "@/db/mongoose";
import { Product } from "@/db/models";

export const dynamic = "force-dynamic";
export const revalidate = 0;

function escapeXml(value: unknown): string {
  const str = String(value ?? "")
    // Strip invalid XML 1.0 control characters
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function toAbsoluteUrl(url: string, baseUrl: string): string {
  const trimmed = (url || "").trim();
  if (!trimmed) return "";
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith("//")) return `https:${trimmed}`;
  return `${baseUrl}${trimmed.startsWith("/") ? "" : "/"}${trimmed}`;
}

export async function GET(req: Request) {
  try {
    await connectDB();

    const reqUrl = new URL(req.url);
    const baseUrl = (
      process.env.NEXT_PUBLIC_SITE_URL ||
      (reqUrl.hostname === "localhost" || reqUrl.hostname === "127.0.0.1"
        ? "https://www.tulsiveda.in"
        : `${reqUrl.protocol}//${reqUrl.host}`)
    ).replace(/\/+$/, "");

    const products = await Product.find({}).sort({ createdAt: -1 }).lean();

    const itemsXml: string[] = [];

    for (const p of products as any[]) {
      const id = String(p._id || p.id || "").trim();
      const title = String(p.name || p.title || "").trim();
      const price = Number(p.price || 0);
      const rawImages: string[] = Array.isArray(p.galleryImages) ? p.galleryImages : [];
      const absoluteImages = rawImages
        .map((img) => toAbsoluteUrl(img, baseUrl))
        .filter(Boolean);

      // Meta Commerce Manager requires id, title, price > 0, and image_link
      if (!id || !title || price <= 0 || absoluteImages.length === 0) {
        continue;
      }

      const description = String(p.description || p.title || title).trim();
      const link = `${baseUrl}/shop/${encodeURIComponent(id)}`;
      const primaryImage = absoluteImages[0];
      const additionalImages = absoluteImages.slice(1, 11);

      const hasStockLimit = typeof p.inStock === "number";
      const availability = hasStockLimit && p.inStock <= 0 ? "out of stock" : "in stock";

      const discountPrice =
        typeof p.discountPrice === "number" && p.discountPrice > 0 && p.discountPrice < price
          ? p.discountPrice
          : null;

      const category = String(p.category || "Ayurveda").trim();
      const medicineType = String(p.medicineType || "").trim();
      const customLabel0 = p.isBestSeller ? "Best Seller" : "Standard";

      const packOptions = Array.isArray(p.packOptions) ? p.packOptions : [];
      const hasVariants = packOptions.length > 0;

      const buildItemXml = ({
        itemId,
        itemGroupId,
        itemTitle,
        itemPrice,
        itemSalePrice,
        variantLabel,
      }: {
        itemId: string;
        itemGroupId?: string;
        itemTitle: string;
        itemPrice: number;
        itemSalePrice: number | null;
        variantLabel?: string;
      }) => {
        const lines: string[] = [
          "    <item>",
          `      <g:id>${escapeXml(itemId)}</g:id>`,
          ...(itemGroupId ? [`      <g:item_group_id>${escapeXml(itemGroupId)}</g:item_group_id>`] : []),
          `      <g:title>${escapeXml(itemTitle)}</g:title>`,
          `      <g:description>${escapeXml(description)}</g:description>`,
          `      <g:link>${escapeXml(link)}</g:link>`,
          `      <g:image_link>${escapeXml(primaryImage)}</g:image_link>`,
          ...additionalImages.map(
            (img) => `      <g:additional_image_link>${escapeXml(img)}</g:additional_image_link>`
          ),
          `      <g:availability>${availability}</g:availability>`,
          `      <g:condition>new</g:condition>`,
          `      <g:price>${itemPrice.toFixed(2)} INR</g:price>`,
          ...(itemSalePrice !== null
            ? [`      <g:sale_price>${itemSalePrice.toFixed(2)} INR</g:sale_price>`]
            : []),
          `      <g:brand>Tulsi Veda</g:brand>`,
          `      <g:google_product_category>Health &amp; Beauty &gt; Health Care</g:google_product_category>`,
          `      <g:product_type>${escapeXml(category)}</g:product_type>`,
          ...(variantLabel ? [`      <g:size>${escapeXml(variantLabel)}</g:size>`] : []),
          `      <g:custom_label_0>${escapeXml(customLabel0)}</g:custom_label_0>`,
          ...(medicineType ? [`      <g:custom_label_1>${escapeXml(medicineType)}</g:custom_label_1>`] : []),
          `      <g:custom_label_2>${escapeXml(category)}</g:custom_label_2>`,
          "    </item>",
        ];
        return lines.join("\n");
      };

      // Primary item — g:id matches content_ids passed by Meta Pixel & CAPI
      itemsXml.push(
        buildItemXml({
          itemId: id,
          itemGroupId: hasVariants ? id : undefined,
          itemTitle: title,
          itemPrice: price,
          itemSalePrice: discountPrice,
        })
      );

      // Additional pack variants (if configured)
      packOptions.forEach((pack: any, idx: number) => {
        const packPrice = Number(pack?.price || 0);
        const packName = String(pack?.packName || "").trim();
        if (!packName || packPrice <= 0) return;
        const packSalePrice =
          typeof pack?.discountPrice === "number" &&
          pack.discountPrice > 0 &&
          pack.discountPrice < packPrice
            ? pack.discountPrice
            : null;
        itemsXml.push(
          buildItemXml({
            itemId: `${id}_v${idx + 1}`,
            itemGroupId: id,
            itemTitle: `${title} - ${packName}`,
            itemPrice: packPrice,
            itemSalePrice: packSalePrice,
            variantLabel: packName,
          })
        );
      });
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss xmlns:g="http://base.google.com/ns/1.0" version="2.0">
  <channel>
    <title>Tulsi Veda Product Catalog</title>
    <link>${escapeXml(baseUrl)}</link>
    <description>Dynamic Meta Product Catalog Feed for Tulsi Veda Ayurvedic Products</description>
${itemsXml.join("\n")}
  </channel>
</rss>`;

    return new NextResponse(xml, {
      status: 200,
      headers: {
        "Content-Type": "application/xml; charset=utf-8",
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        "X-Robots-Tag": "noindex",
      },
    });
  } catch (error: any) {
    console.error("META_CATALOG_FEED_ERROR:", error);
    return new NextResponse(
      `<?xml version="1.0" encoding="UTF-8"?><error>Failed to generate Meta catalog feed</error>`,
      {
        status: 500,
        headers: { "Content-Type": "application/xml; charset=utf-8" },
      }
    );
  }
}
