const MASTER_CATEGORIES = [
  {
    id: "tech_digital",
    name: "Technology & Digital Tools",
    subCategories: [
      "Web Hosting, Domains & Cloud",
      "Software & Productivity Tools",
      "Smartphones, Laptops & Accessories",
      "Audio, Wearables & Smart Devices",
      "Camera, Mic & Studio Gear"
    ]
  },
  {
    id: "health_ayurveda",
    name: "Health, Fitness & Ayurveda",
    subCategories: [
      "Ayurveda & Herbal Wellness",
      "Nutrition, Diet & Supplements",
      "Fitness, Yoga & Workout Gear",
      "Skin Care, Hair Care & Hygiene",
      "Sleep, Calm & Stress Relief"
    ]
  },
  {
    id: "finance_business",
    name: "Finance & Business",
    subCategories: [
      "Budgeting & Expense Planning",
      "Investing & Market Guides",
      "Online Business & Creators",
      "Accounting & Tax Tools"
    ]
  },
  {
    id: "education_courses",
    name: "Education & Courses",
    subCategories: [
      "Skill & Coding Courses",
      "Books, Guides & Templates",
      "Self-Growth & Productivity",
      "Languages & Exam Prep"
    ]
  },
  {
    id: "fashion_lifestyle",
    name: "Fashion & Accessories",
    subCategories: [
      "Clothing & Daily Wear",
      "Footwear & Sports Wear",
      "Watches, Eyewear & Bags"
    ]
  },
  {
    id: "home_kitchen",
    name: "Home, Kitchen & Garden",
    subCategories: [
      "Kitchen & Dining Items",
      "Home Decor & Storage",
      "Garden, DIY & Pet Care"
    ]
  },
  {
    id: "travel_outdoor",
    name: "Travel & Outdoor",
    subCategories: [
      "Trips & Stay Ideas",
      "Travel Bags & Outdoor Gear"
    ]
  },
  {
    id: "eco_solar",
    name: "Eco-Friendly & Solar",
    subCategories: [
      "Solar Lights & Power Gear",
      "Everyday Eco Items"
    ]
  },
  {
    id: "gaming_trending",
    name: "Gaming & Popular Picks",
    subCategories: [
      "Gaming Gear & Digital Items",
      "Popular & Budget Picks"
    ]
  }
];

function registerCategoryRoutes(app) {
  app.get("/api/categories", (req, res) => {
    res.json({
      ok: true,
      totalMainCategories: MASTER_CATEGORIES.length,
      categories: MASTER_CATEGORIES
    });
  });
}

module.exports = { MASTER_CATEGORIES, registerCategoryRoutes };
