const express = require("express");
const router = express.Router();

function escapeRegex(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function clean(val, maxLen = 100) {
  return String(val === undefined || val === null ? "" : val)
    .trim()
    .slice(0, maxLen);
}

function normalize(doc) {
  if (!doc || typeof doc !== "object") return null;
  const title = clean(
    doc.title || doc.name || doc.productName || doc.product_title || "",
    200
  );
  if (!title) return null;

  const images = Array.isArray(doc.images) && doc.images.length
    ? doc.images.filter(Boolean)
    : Array.isArray(doc.imageUrls) && doc.imageUrls.length
    ? doc.imageUrls.filter(Boolean)
    : [doc.image || doc.imageUrl || doc.thumbnail].filter(Boolean);

  return {
    id: String(doc._id || doc.id || ""),
    title,
    category: clean(doc.category || doc.categoryName || doc.department || "", 80),
    price: doc.price ?? doc.salePrice ?? doc.offerPrice ?? doc.amount ?? "",
    currency: clean(doc.currency || doc.currencyCode || "USD", 12),
    priceTier: clean(doc.priceTier || "", 20),
    timeframe: clean(doc.timeframe || "", 30),
    trendingScore: Number(doc.trendingScore || 0),
    trending: Boolean(doc.trending || Number(doc.trendingScore || 0) > 0),
    brand: clean(doc.brand || doc.company || doc.merchant || doc.seller || "", 100),
    url: clean(
      doc.url ||
        doc.buyUrl ||
        doc.affiliateUrl ||
        doc.productUrl ||
        doc.programUrl ||
        doc.networkUrl ||
        "",
      500
    ),
    images,
    description: clean(doc.description || doc.shortDesc || doc.fullDesc || doc.summary || "", 1000),
    isActive: doc.isActive === undefined ? true : Boolean(doc.isActive),
  };
}

function getCollection(req) {
  const db =
    (req.app && req.app.locals && (req.app.locals.db || req.app.locals.mongoDb)) ||
    (req.db || null);
  if (db && typeof db.collection === "function") {
    return db.collection("products");
  }
  return null;
}

router.get("/products", async (req, res) => {
  try {
    const col = getCollection(req);
    if (!col) {
      return res.json({ ok: true, connected: false, readOnly: true, count: 0, products: [] });
    }

    const filter = {};
    const category = clean(req.query.category || "", 80);
    const q = clean(req.query.q || "", 120);

    if (category && category.toLowerCase() !== "all") {
      const categoryRx = new RegExp(escapeRegex(category), "i");
      filter.$or = [
        { category: categoryRx },
        { categoryName: categoryRx },
        { department: categoryRx },
      ];
    }

    if (q) {
      const safe = escapeRegex(q);
      const searchRx = new RegExp(safe, "i");
      const searchOr = [
        { title: searchRx },
        { name: searchRx },
        { productName: searchRx },
        { description: searchRx },
        { brand: searchRx },
        { category: searchRx },
      ];
      if (filter.$or) {
        filter.$and = [{ $or: filter.$or }, { $or: searchOr }];
        delete filter.$or;
      } else {
        filter.$or = searchOr;
      }
    }

    const docs = await col
      .find(filter)
      .sort({ trendingScore: -1, updatedAt: -1, createdAt: -1 })
      .limit(100)
      .toArray();

    let products = docs.map(normalize).filter(Boolean);

    const tier = clean(req.query.priceTier || "", 20).toLowerCase();
    if (tier && tier !== "all") {
      products = products.filter((p) => String(p.priceTier || "").toLowerCase() === tier);
    }

    if (String(req.query.trending || "").toLowerCase() === "true") {
      products = products
        .filter((p) => p.trendingScore > 0)
        .sort((a, b) => b.trendingScore - a.trendingScore);
    }

    return res.json({
      ok: true,
      connected: true,
      readOnly: true,
      count: products.length,
      products,
    });
  } catch (error) {
    console.error("Product catalog read failed:", error.message);
    return res.status(503).json({
      ok: false,
      connected: false,
      products: [],
      message: "Could not read product catalog.",
    });
  }
});

module.exports = router;
