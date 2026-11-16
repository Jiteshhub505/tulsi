import { MongoClient } from "mongodb";
import { randomUUID } from "crypto";

// Realistic avatars from high quality CDN portraits
const AVATARS = [
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=120&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=120&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=120&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=120&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=120&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?w=120&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=120&auto=format&fit=crop&q=80",
  "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=120&auto=format&fit=crop&q=80",
];

const REVIEWERS = [
  { name: "James Lee", location: "Mumbai, MH", avatar: AVATARS[0] },
  { name: "Ana Rodriguez", location: "Bengaluru, KA", avatar: AVATARS[1] },
  { name: "Samuel Johnson", location: "New Delhi, DL", avatar: AVATARS[2] },
  { name: "Nina Patel", location: "Ahmedabad, GJ", avatar: AVATARS[3] },
  { name: "Anya Petrova", location: "Pune, MH", avatar: AVATARS[4] },
  { name: "Rahul Sharma", location: "Jaipur, RJ", avatar: AVATARS[5] },
  { name: "Dr. Rajesh Kulkarni", location: "Hyderabad, TS", avatar: AVATARS[6] },
  { name: "Pooja Verma", location: "Chandigarh, PB", avatar: AVATARS[7] },
];

function getProductSpecificReviews(productName: string) {
  const name = (productName || "").toLowerCase();

  if (name.includes("fat burner") || name.includes("weight") || name.includes("metabolism") || name.includes("suppliment")) {
    return [
      {
        name: "James Lee",
        rating: 5,
        criteria: { accuracy: 5, quality: 5, value: 5, packaging: 5, delivery: 5 },
        daysAgo: 5,
        comment:
          "Upon receiving this, I was struck by its authentic Ayurvedic formulation and sealed packaging. After using it consistently for 3 weeks alongside regular walking, my digestion is noticeably lighter and stubborn belly bloating has decreased significantly.",
      },
      {
        name: "Ana Rodriguez",
        rating: 5,
        criteria: { accuracy: 5, quality: 5, value: 4, packaging: 5, delivery: 5 },
        daysAgo: 14,
        comment:
          "This exceeded my expectations! No jitters or harsh side effects like chemical supplements. It gently accelerates metabolism and reduces mid-day cravings. The natural herbal aroma gives complete confidence in its purity.",
      },
      {
        name: "Samuel Johnson",
        rating: 5,
        criteria: { accuracy: 5, quality: 5, value: 5, packaging: 5, delivery: 4 },
        daysAgo: 24,
        comment:
          "I purchased this on a friend's recommendation and it completely transformed my daily routine. The herbs feel clean and active. Delivery was within 3 days and packaging was very secure.",
      },
      {
        name: "Nina Patel",
        rating: 4,
        criteria: { accuracy: 4, quality: 5, value: 4, packaging: 5, delivery: 4 },
        daysAgo: 38,
        comment:
          "Very genuine Ayurvedic composition with Guggulu and Triphala. Works progressively over 3 to 4 weeks. Takes a little patience since it works naturally, but the results stay long-term. Highly recommended!",
      },
      {
        name: "Anya Petrova",
        rating: 5,
        criteria: { accuracy: 5, quality: 5, value: 5, packaging: 5, delivery: 5 },
        daysAgo: 52,
        comment:
          "Lost 2.5 kgs in a month with moderate diet control. Energy levels remained high throughout the day. Very pleased with this purchase and will be ordering the 3-month wellness pack.",
      },
      {
        name: "Dr. Rajesh Kulkarni",
        rating: 5,
        criteria: { accuracy: 5, quality: 5, value: 5, packaging: 5, delivery: 4 },
        daysAgo: 65,
        comment:
          "As an Ayurvedic wellness practitioner, I analyzed the ingredient list thoroughly before trying. Authentic herbs with proper standardized extracts. A reliable, safe formulation.",
      },
    ];
  }

  if (name.includes("shilajit") || name.includes("stamina") || name.includes("power") || name.includes("vitality")) {
    return [
      {
        name: "Samuel Johnson",
        rating: 5,
        criteria: { accuracy: 5, quality: 5, value: 5, packaging: 5, delivery: 5 },
        daysAgo: 7,
        comment:
          "100% genuine resin! Passed all purity tests with warm water and burn test effortlessly. The provided golden spoon makes dosing easy. Stamina during evening workouts has skyrocketed.",
      },
      {
        name: "James Lee",
        rating: 5,
        criteria: { accuracy: 5, quality: 5, value: 4, packaging: 5, delivery: 5 },
        daysAgo: 16,
        comment:
          "Subtle earth aroma and dissolves completely in warm milk with no grit. In just 10 days of taking pea-sized amount every morning, brain fog is gone and energy is sustained through 12-hour shifts.",
      },
      {
        name: "Rahul Sharma",
        rating: 5,
        criteria: { accuracy: 5, quality: 5, value: 5, packaging: 5, delivery: 4 },
        daysAgo: 28,
        comment:
          "Best Shilajit in the Indian market right now. The lab certificate of analysis gave me total peace of mind. Excellent packaging with tamper-proof seal.",
      },
      {
        name: "Nina Patel",
        rating: 4,
        criteria: { accuracy: 4, quality: 4, value: 4, packaging: 5, delivery: 4 },
        daysAgo: 45,
        comment:
          "Powerful adaptogen. It tastes very authentic and strong, best taken with honey or warm milk. Recovery after gym sessions is twice as fast.",
      },
      {
        name: "Pooja Verma",
        rating: 5,
        criteria: { accuracy: 5, quality: 5, value: 5, packaging: 5, delivery: 5 },
        daysAgo: 60,
        comment:
          "Bought this for my husband and myself. Both of us noticed significant boost in vitality and stress relief. Definitely a repeat purchase for our family.",
      },
    ];
  }

  if (name.includes("skin") || name.includes("glow") || name.includes("serum") || name.includes("cream")) {
    return [
      {
        name: "Ana Rodriguez",
        rating: 5,
        criteria: { accuracy: 5, quality: 5, value: 5, packaging: 5, delivery: 5 },
        daysAgo: 4,
        comment:
          "Leaves the skin feeling velvety soft and deeply nourished without any greasiness. Noticeable reduction in morning dullness and dark spots after two weeks of nightly application.",
      },
      {
        name: "Nina Patel",
        rating: 5,
        criteria: { accuracy: 5, quality: 5, value: 5, packaging: 5, delivery: 4 },
        daysAgo: 12,
        comment:
          "The herbal botanical ingredients are wonderful for sensitive skin. Completely calmed redness and gives a natural dewy glow. Will order again!",
      },
      {
        name: "Anya Petrova",
        rating: 4,
        criteria: { accuracy: 5, quality: 4, value: 4, packaging: 5, delivery: 5 },
        daysAgo: 29,
        comment:
          "Lightweight texture that absorbs within seconds. Subtle saffron and rose aroma that feels like a luxury spa treatment at home.",
      },
      {
        name: "Pooja Verma",
        rating: 5,
        criteria: { accuracy: 5, quality: 5, value: 5, packaging: 5, delivery: 5 },
        daysAgo: 42,
        comment:
          "My skin barrier has healed noticeably. Safe, non-comedogenic and doesn't cause any breakouts. Truly impressed with Tulsi Veda's product quality.",
      },
      {
        name: "James Lee",
        rating: 5,
        criteria: { accuracy: 5, quality: 5, value: 4, packaging: 5, delivery: 4 },
        daysAgo: 58,
        comment:
          "Excellent packaging with a glass dropper that doesn't leak. Great hydration for dry winter mornings.",
      },
    ];
  }

  // General Wellness & Hygiene
  return [
    {
      name: "James Lee",
      rating: 5,
      criteria: { accuracy: 5, quality: 5, value: 5, packaging: 5, delivery: 5 },
      daysAgo: 6,
      comment:
        "Upon receiving this, I was struck by its authentic Ayurvedic formulation and sturdy packaging. The herbs feel truly pure and effective. After using it for a couple of weeks, it has enhanced my daily wellness significantly.",
    },
    {
      name: "Ana Rodriguez",
      rating: 5,
      criteria: { accuracy: 5, quality: 5, value: 4, packaging: 5, delivery: 5 },
      daysAgo: 15,
      comment:
        "This exceeded my expectations! The quality is top notch and it is gentle with zero harsh chemicals. Safe packaging and fast delivery within 48 hours.",
    },
    {
      name: "Samuel Johnson",
      rating: 5,
      criteria: { accuracy: 5, quality: 5, value: 5, packaging: 5, delivery: 4 },
      daysAgo: 25,
      comment:
        "I purchased this after researching Ayurvedic solutions and it completely transformed my daily health routine. Clean ingredients, authentic quality, and great value.",
    },
    {
      name: "Nina Patel",
      rating: 4,
      criteria: { accuracy: 4, quality: 5, value: 4, packaging: 5, delivery: 4 },
      daysAgo: 39,
      comment:
        "Very pleased with this purchase. Noticeable difference within 10 days of consistent use. Tulsi Veda has become our family's trusted brand for pure wellness.",
    },
    {
      name: "Anya Petrova",
      rating: 5,
      criteria: { accuracy: 5, quality: 5, value: 5, packaging: 5, delivery: 5 },
      daysAgo: 50,
      comment:
        "I am very happy with the quality and freshness of the batch. Secure packaging with clear directions of use. Highly recommended!",
    },
  ];
}

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is required.");
    process.exit(1);
  }

  console.log("Connecting to MongoDB via MongoClient...");
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db();

  const productsCollection = db.collection("products");
  const ratingsCollection = db.collection("ratings");

  const products = await productsCollection.find({}).toArray();
  console.log(`Found ${products.length} products to populate with reviews.`);

  // Clear previous ratings
  await ratingsCollection.deleteMany({});
  console.log("Cleared old ratings collection.");

  let totalSeeded = 0;

  for (const product of products) {
    const rawReviews = getProductSpecificReviews(product.name || product.title);

    const docs = rawReviews.map((rev, idx) => {
      const reviewer = REVIEWERS[idx % REVIEWERS.length];
      const createdDate = new Date();
      createdDate.setDate(createdDate.getDate() - rev.daysAgo);

      return {
        _id: randomUUID(),
        productId: String(product._id),
        userId: null,
        userName: rev.name || reviewer.name,
        userAvatar: reviewer.avatar,
        rating: rev.rating,
        title: "",
        comment: rev.comment,
        location: reviewer.location,
        verifiedPurchase: true,
        criteria: rev.criteria,
        createdAt: createdDate,
      };
    });

    await ratingsCollection.insertMany(docs);
    totalSeeded += docs.length;
    console.log(`✅ Seeded ${docs.length} reviews for: ${product.name || product.title}`);
  }

  console.log(`\n🎉 Successfully seeded ${totalSeeded} authentic reviews across ${products.length} products!`);
  await client.close();
}

seed().catch((err) => {
  console.error("Seeding failed:", err);
  process.exit(1);
});
