import dynamic from "next/dynamic";
import Hero from "@/components/landing/Hero";
import Products from "@/components/landing/Products";
import WavyBanner from "@/components/landing/WavyBanner";
import BogoLiveBanner from "@/components/landing/BogoLiveBanner";
import { getLandingProducts } from "@/lib/products/getLandingProducts";

const TulsiCoinsBanner = dynamic(() => import("@/components/landing/TulsiCoinsBanner"));
const PromoBanner = dynamic(() => import("@/components/landing/PromoBanner"));
const HeroFIlterProducts = dynamic(() => import("@/components/landing/HeroFIlterProducts"));
const Features = dynamic(() => import("@/components/landing/Features"));
const WhyChooseUs = dynamic(() => import("@/components/landing/WhyChooseUs"));
const Testimonial = dynamic(() => import("@/components/landing/Testimonial"));

export const revalidate = 60; // ISR cache revalidation every 60s for ultra-fast production delivery

export default async function Home() {
  const products = await getLandingProducts();
  const painOilProduct = products.find((p) => {
    const text = `${p.name} ${p.title ?? ""}`.toLowerCase();
    return text.includes("pain") || text.includes("oil");
  });

  return (
    <div>
      <Hero products={products} />
      <WavyBanner />
      <Products initialProducts={products} />
      <BogoLiveBanner product={painOilProduct} />
      <PromoBanner />
      <HeroFIlterProducts />
      <TulsiCoinsBanner />
      <Features />
      <WhyChooseUs />
      <Testimonial />
    </div>
  );
}
