import Hero from "@/components/landing/Hero";
import BogoLiveBanner from "@/components/landing/BogoLiveBanner";
import Testimonial from "@/components/landing/Testimonial";
import Products from "@/components/landing/Products";
import TulsiCoinsBanner from "@/components/landing/TulsiCoinsBanner";
import Features from "@/components/landing/Features";
import WhyChooseUs from "@/components/landing/WhyChooseUs";
import HeroFIlterProducts from "@/components/landing/HeroFIlterProducts";
import WavyBanner from "@/components/landing/WavyBanner";
import PromoBanner from "@/components/landing/PromoBanner";
import { getLandingProducts } from "@/lib/products/getLandingProducts";

export const revalidate = 60; // ISR cache revalidation every 60s for ultra-fast production delivery

export default async function Home() {
  const products = await getLandingProducts();
  const painOilProduct = products.find((p) => {
    const text = `${p.name} ${p.title ?? ""}`.toLowerCase();
    return text.includes("pain") || text.includes("oil");
  });

  return (
    <div>
      <Hero />
      <WavyBanner />
      <Products initialProducts={products} />
      <BogoLiveBanner product={painOilProduct} />
      <TulsiCoinsBanner />
      <PromoBanner />
      <HeroFIlterProducts />
      <Features />
      <WhyChooseUs />
      <Testimonial />
    </div>
  );
}
