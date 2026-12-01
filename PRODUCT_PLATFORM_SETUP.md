# Super Studio — Product Discovery deployment

## Product platform (not a video platform)
- The public Home screen is the single product-discovery feed. The existing feed layout and navigation are retained.
- Product records are read from MongoDB database `MangoTV` (configurable) and collection `products` (configurable).
- Catalog endpoints are read-only. They never insert, update, or delete product/video records and never query a video collection.
- No demo product cards or fake affiliate URLs are shown when the catalog is empty.
- Search, category selection, trending and price filters operate on the returned product catalog.

## Hosting environment
Set these variables in hosting Environment Variables (never commit credentials):
- `MONGO_URI` (or `MONGODB_URI`): MongoDB connection string with read access to the product collection.
- `MONGO_DB_NAME=MangoTV` (change only if the existing database has a different exact name).
- `MONGO_PRODUCTS_COLLECTION=products` (change only if the product collection has a different exact name).
- `PORT` is supplied by most hosting providers.

Start command: `npm start`
Health: `/health`
Product catalog: `/api/catalog`
Catalog status: `/api/catalog/status`
Research source configuration: `/api/research/status`

## Product record compatibility
The read-only adapter accepts common field names such as `title/name/productName`, `category/categoryName`, `price/salePrice/amount`, `images/imageUrl/thumbnail`, `brand/company/merchant`, and `buyUrl/affiliateUrl/productUrl/url`. Only records with a title/name are returned. The product collection must contain product records; do not point this adapter at a video collection.

## Quora and RSS decision support
Configure `QUORA_SOURCE_URL` with a permitted public reference and `RSS_FEED_URLS` with approved RSS feed URLs separated by commas. This release exposes source readiness and source provenance; it does not scrape Quora, fabricate ratings, or claim a true/false percentage without evidence. Provider-specific adapters can be added later using permitted APIs/feeds.

## Affiliate APIs
ClickBank, ShareASale and other API credentials are intentionally blank and optional for this release. Product cards show a Buy action only when the product record has a real outbound URL. Add credentials later without changing the Home screen.

## Safety and data boundaries
- The catalog adapter only reads the configured products collection.
- It does not write to MongoDB.
- It does not access, upload, modify, or delete videos.
- Use a MongoDB user with read-only permission on the configured product collection.
