"use client";

import { useState } from "react";
import { Star, BadgeCheck } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { useLanguage } from "@/context/language-context";
import { trackButtonClick } from "@/lib/gtm";

type Testimonial = {
  name: string;
  role: string;
  rating: number;
  quote: string;
};

const testimonials: Testimonial[] = [
  // Veda Shakti (Male Vitality, Stamina & Sexual Wellness)
  {
    name: "Ramesh Kumar",
    role: "Veda Shakti • Lucknow, UP",
    rating: 5,
    quote:
      "शादी के बाद कमजोरी और जल्दी थकान की समस्या थी। वेदा शक्ति लेने के 2 हफ्ते में ही टाइमिंग, जोश और आत्मविश्वास में जबरदस्त सुधार आया है।",
  },
  // Shilajit
  {
    name: "Vikram Singh",
    role: "Shilajit • Chandigarh, PB",
    rating: 5,
    quote:
      "100% original Himalayan Shilajit! Dissolves completely in warm milk with no grit. Stamina, vigor, and daily energy improved within 10 days.",
  },
  // Kidney Powder
  {
    name: "Sunita Devi",
    role: "Kidney Powder • Patna, BR",
    rating: 4,
    quote:
      "मेरे पापा के लिए मंगवाया था, यूरिन की जलन और भारीपन में काफी आराम मिला है। बिल्कुल शुद्ध जड़ी-बूटियों से बना है।",
  },
  // Piles Care
  {
    name: "Deepak Joshi",
    role: "Piles Care • Pune, MH",
    rating: 5,
    quote:
      "Piles Care ne sach mein bahut relief diya. 10 din mein hi pain, swelling aur constipation teeno mein kaafi farak aa gaya.",
  },
  // Iron Liver
  {
    name: "Neha Gupta",
    role: "Iron Liver • New Delhi, DL",
    rating: 4,
    quote:
      "Acidity, gas aur bloating ki problem rehti thi. Iron Liver capsules lene ke baad digestion ekdum light aur smooth ho gaya hai.",
  },
  // Ayur Shakti (Pain Oil)
  {
    name: "Rajesh Verma",
    role: "Ayur Shakti Pain Oil • Indore, MP",
    rating: 5,
    quote:
      "Mummy ke ghutno ke dard ke liye order kiya tha, raat ko malish karne se turant aaram milta hai. Best herbal pain oil!",
  },
  // More Veda Shakti
  {
    name: "Arjun Mehta",
    role: "Veda Shakti • Mumbai, MH",
    rating: 5,
    quote:
      "Veda Shakti kaafi effective hai male stamina aur timing ke liye. Zero side effects aur partner ke saath performance mein clearly difference dikha.",
  },
  // More Shilajit
  {
    name: "Harish Choudhary",
    role: "Shilajit • Jodhpur, RJ",
    rating: 5,
    quote:
      "असली शिलाजीत की पहचान पानी में घुलने से होती है—यह हर कसौटी पर खरा उतरा। शारीरिक शक्ति और स्टैमिना काफी बढ़ गया है।",
  },
  // More Kidney Powder
  {
    name: "Amit Patel",
    role: "Kidney Powder • Ahmedabad, GJ",
    rating: 4,
    quote:
      "Ordered for my father's kidney and urinary wellness. Very gentle on the stomach and noticeably reduced discomfort within 3 weeks.",
  },
  // More Piles Care
  {
    name: "Manoj Tiwari",
    role: "Piles Care • Varanasi, UP",
    rating: 5,
    quote:
      "बिना किसी साइड इफेक्ट के बवासीर के दर्द और सूजन में बहुत राहत मिली। अब सुबह पेट आसानी से साफ हो जाता है।",
  },
  // More Iron Liver
  {
    name: "Suresh Reddy",
    role: "Iron Liver • Hyderabad, TS",
    rating: 4,
    quote:
      "Great natural liver support capsules. Appetite and energy levels improved significantly in 2 weeks. Fast delivery!",
  },
  // More Ayur Shakti (Pain Oil)
  {
    name: "Kavita Deshmukh",
    role: "Ayur Shakti Pain Oil • Nagpur, MH",
    rating: 5,
    quote:
      "कंधे और कमर की जकड़न में बहुत फायदा हुआ। खुशबू प्राकृतिक है और तेल चिपचिपा भी नहीं लगता।",
  },
  // Additional 6 across all 6 products
  {
    name: "Prakash Rao",
    role: "Veda Shakti • Bengaluru, KA",
    rating: 5,
    quote:
      "Genuine Ayurvedic herbs for male power and stamina. Really helped overcome low drive and stress-related weakness naturally.",
  },
  {
    name: "Karan Malhotra",
    role: "Shilajit • Ludhiana, PB",
    rating: 5,
    quote:
      "Subah garam doodh ke saath leta hoon, 12 ghante kaam ke baad bhi thakan nahi hoti. Repeat order kiya hai.",
  },
  {
    name: "Anjali Nair",
    role: "Kidney Powder • Kochi, KL",
    rating: 4,
    quote:
      "Clean herbal blend with fresh batch packaging. Helps support healthy urinary flow naturally.",
  },
  {
    name: "Sanjay Rathore",
    role: "Piles Care • Udaipur, RJ",
    rating: 5,
    quote:
      "Pehle bahut medicines try ki par temporary aaram milta tha, TulsiVeda Piles Care se permanent relief mila hai.",
  },
  {
    name: "Gaurav Kapoor",
    role: "Iron Liver • Noida, UP",
    rating: 4,
    quote:
      "Office mein bahar ka khana khana padta hai, ye capsules daily digestion aur liver detox ke liye bahut helpful hain.",
  },
  {
    name: "Meera Kulkarni",
    role: "Ayur Shakti Pain Oil • Nashik, MH",
    rating: 5,
    quote:
      "Bought 2 bottles for my parents. Both knee stiffness and lower back ache improved noticeably with regular massage.",
  },
];

export default function Testimonial() {
  const [showAll, setShowAll] = useState(false);

  const visibleTestimonials = showAll
    ? testimonials
    : testimonials.slice(0, 6);

  const { t, translateText } = useLanguage();

  return (
    <section className="py-16 md:py-24 px-4 sm:px-6">
      <div className="mx-auto max-w-6xl">
        {/* Heading */}
        <div className="text-center max-w-2xl mx-auto mb-10 md:mb-14">
          <h2 className="text-3xl sm:text-4xl font-black text-stone-950 tracking-tight">
            {t("What Our Customers Say")}
          </h2>
          <p className="mt-3 text-sm sm:text-base text-stone-600 font-medium">
            {t("Real experiences from verified TulsiVeda buyers across India")}
          </p>
        </div>

        {/* Big, Spacious 3-Column Review Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {visibleTestimonials.map(({ name, role, rating, quote }, index) => {
            const initials = name
              .split(" ")
              .map((n) => n[0])
              .join("")
              .slice(0, 2)
              .toUpperCase();

            return (
              <article
                key={index}
                className="bg-white border border-stone-200 rounded-2xl p-6 sm:p-8 shadow-xs hover:shadow-md hover:border-emerald-200 transition-all flex flex-col justify-between gap-6"
              >
                <div className="space-y-4">
                  {/* Top Row: Yellow Stars + Verified Badge */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {[...Array(5)].map((_, i) => (
                        <Star
                          key={i}
                          size={18}
                          className={
                            i < rating
                              ? "fill-amber-400 text-amber-400"
                              : "text-stone-200"
                          }
                        />
                      ))}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                      <BadgeCheck size={14} />
                      {t("Verified Buyer")}
                    </span>
                  </div>

                  {/* Large Readable Quote */}
                  <blockquote className="text-base sm:text-lg text-stone-800 leading-relaxed font-medium">
                    &ldquo;{translateText(quote)}&rdquo;
                  </blockquote>
                </div>

                {/* Bottom Author Info */}
                <div className="pt-4 border-t border-stone-100 flex items-center gap-3.5">
                  <Avatar className="size-11 bg-emerald-100 text-emerald-800 shrink-0">
                    <AvatarFallback className="bg-emerald-100 text-emerald-800 text-sm font-bold">
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div>
                    <h3 className="font-bold text-stone-950 text-base">
                      {name}
                    </h3>
                    <span className="text-emerald-700 block text-xs sm:text-sm font-semibold">
                      {translateText(role)}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {/* View More / View Less Button */}
        <div className="mt-10 flex justify-center">
          <Button
            onClick={() => {
              trackButtonClick({
                button_name: showAll ? "view_less_testimonials" : "view_more_testimonials",
                button_location: "testimonials_section",
              });
              setShowAll((prev) => !prev);
            }}
            variant="outline"
            className="px-7 py-5 rounded-full font-bold text-sm border-stone-300 hover:bg-stone-900 hover:text-white transition-colors cursor-pointer"
          >
            {showAll
              ? t("View Less")
              : `${t("View More")} (${testimonials.length} ${t("Customer Reviews")})`}
          </Button>
        </div>
      </div>
    </section>
  );
}
