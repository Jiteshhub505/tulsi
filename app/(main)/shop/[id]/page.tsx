import { cache } from "react";
import { unstable_cache } from "next/cache";
import SingleProduct from "@/components/shopping/SingleProduct";
import connectDB from "@/db/mongoose";
import { Product } from "@/db/models";
import { notFound } from "next/navigation";
import { getOptimizedImageUrl } from "@/lib/image-utils";
import type { Metadata } from "next";

export const revalidate = 60;

const fetchProductById = unstable_cache(
  async (id: string) => {
    try {
      await connectDB();
      const doc = await Product.findById(id).lean();
      return doc ? JSON.parse(JSON.stringify(doc)) : null;
    } catch (err) {
      console.error("Server product fetch error:", err);
      return null;
    }
  },
  ["product-by-id"],
  { revalidate: 60 }
);

const getCachedProduct = cache(async (id: string) => fetchProductById(id));

export async function generateStaticParams() {
  try {
    await connectDB();
    const products = await Product.find({}).select("_id").lean();
    return products.map((p: any) => ({ id: String(p._id) }));
  } catch {
    return [];
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const product = await getCachedProduct(id);
  if (!product) return { title: "Product | Tulsi Veda" };
  return {
    title: `${product.name || product.title} | Tulsi Veda`,
    description: product.description?.slice(0, 160),
    openGraph: {
      images: product.galleryImages?.[0]
        ? [getOptimizedImageUrl(product.galleryImages[0], { width: 750 })]
        : [],
    },
  };
}

export const page = async ({ params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  const initialProduct = await getCachedProduct(id);

  if (!initialProduct) {
    return notFound();
  }

  const heroImage = getOptimizedImageUrl(initialProduct.galleryImages?.[0], {
    width: 750,
    quality: "auto:good",
  });

  return (
    <>
      {/* Preload exact hero image URL for instant LCP */}
      <link rel="preload" as="image" href={heroImage} fetchPriority="high" />
      <SingleProduct id={id} initialProduct={initialProduct} />
    </>
  );
};

export default page;
