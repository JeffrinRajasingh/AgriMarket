// backend/server.js

require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const path = require("path");
const fs = require("fs");
const multer = require("multer");
const nodemailer = require("nodemailer");
const app = express();

/*-------------------------SMTP------------------------------*/
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

async function sendMail({ to, subject, html }) {
  const from = process.env.EMAIL_FROM || process.env.EMAIL_USER;
  return transporter.sendMail({ from, to, subject, html });
}

const appBaseUrl = process.env.APP_BASE_URL || "http://localhost:3000";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN")}`;

function renderTable(items) {
  const rows = items.map(i => `
    <tr>
      <td style="padding:8px;border:1px solid #e5e7eb;">${i.name}</td>
      <td style="padding:8px;border:1px solid #e5e7eb;">${i.quantity} ${i.unit}</td>
      <td style="padding:8px;border:1px solid #e5e7eb;">${inr(i.pricePerUnit)}</td>
      <td style="padding:8px;border:1px solid #e5e7eb;">${inr(i.quantity * i.pricePerUnit)}</td>
    </tr>
  `).join("");
  return `
    <table cellspacing="0" cellpadding="0" style="border-collapse:collapse;width:100%;font-family:system-ui,Segoe UI,Roboto,Arial;">
      <thead>
        <tr style="background:#f3f4f6">
          <th style="text-align:left;padding:8px;border:1px solid #e5e7eb;">Product</th>
          <th style="text-align:left;padding:8px;border:1px solid #e5e7eb;">Qty</th>
          <th style="text-align:left;padding:8px;border:1px solid #e5e7eb;">Price/Unit</th>
          <th style="text-align:left;padding:8px;border:1px solid #e5e7eb;">Subtotal</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

function wrapEmail({ title, body, ctaLabel, ctaHref, totalText }) {
  return `
  <div style="max-width:640px;margin:0 auto;padding:16px;font-family:system-ui,Segoe UI,Roboto,Arial;color:#0f172a;">
    <h2 style="margin:0 0 12px;color:#2f8d46;">${title}</h2>
    <div style="background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;padding:14px;box-shadow:0 8px 22px rgba(16,24,40,.06)">
      ${body}
      ${totalText ? `<h3 style="margin:14px 0 0;">${totalText}</h3>` : ""}
      ${ctaHref ? `
        <div style="margin-top:14px">
          <a href="${ctaHref}"
            style="display:inline-block;background:#2f8d46;color:#fff;text-decoration:none;padding:10px 14px;border-radius:8px;font-weight:700">
            ${ctaLabel || "View"}
          </a>
        </div>` : ""
      }
    </div>
    <p style="color:#6b7280;font-size:12px;margin-top:10px">This is an automated message from AgriConnect.</p>
  </div>`;
}

/* -------------------------- Middleware & Static -------------------------- */
app.use(cors());
app.use(express.json());

const UPLOAD_DIR = path.join(__dirname, "uploads");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR, { recursive: true });
app.use("/uploads", express.static(UPLOAD_DIR));

/* -------------------------------- Config -------------------------------- */
const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/Farmer";

/* ------------------------------- DB Connect ----------------------------- */
mongoose
  .connect(MONGO_URI, { autoIndex: true })
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => {
    console.error("❌ MongoDB connection error:", err.message);
    process.exit(1);
  });

/* -------------------------------- Models -------------------------------- */
// Users (collection: users)
const userSchema = new mongoose.Schema(
  {
    email: { type: String, unique: true, required: true, trim: true },
    password: { type: String, required: true }, // plaintext for parity with your current app
    role: { type: String, enum: ["farmer", "buyer"], required: true },
  },
  { timestamps: true }
);
const User = mongoose.model("User", userSchema, "users");

// FarmerDashboard (collection: FarmerDashboard)
const farmerDashboardSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true },
    totalListings: { type: Number, default: 0 },
    activeListings: { type: Number, default: 0 },
    soldListings: { type: Number, default: 0 }, // units sold
    orders: { type: Number, default: 0 }, // distinct orders count (per farmer)
    revenue: { type: Number, default: 0 },
    profileViews: { type: Number, default: 0 },
    averageRating: { type: Number, default: 0 },
    topProduct: { type: String, default: "N/A" },
    recentActivities: [
      {
        action: String,
        productName: String,
        orderId: String,
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true }
);
const FarmerDashboard = mongoose.model(
  "FarmerDashboard",
  farmerDashboardSchema,
  "FarmerDashboard"
);

// BuyerDashboard (collection: BuyerDashboard)
const buyerDashboardSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true },
    wishlistCount: { type: Number, default: 0 },
  },
  { timestamps: true }
);
const BuyerDashboard = mongoose.model(
  "BuyerDashboard",
  buyerDashboardSchema,
  "BuyerDashboard"
);
// --- Chat (collection: Chats)
const chatSchema = new mongoose.Schema(
  {
    from: { type: String, required: true, index: true }, // email
    to:   { type: String, required: true, index: true }, // email
    text: { type: String, default: "" },
    orderId: { type: String, default: "" }, 
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);
// fast queries for conversations
chatSchema.index({ from: 1, to: 1, createdAt: -1 });
const Chat = mongoose.model("Chat", chatSchema, "Chats");

// Products (collection: Products)
const productSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, index: true }, // farmer's email
    name: { type: String, required: true, trim: true },
    category: { type: String, required: true },
    unit: { type: String, required: true }, // e.g., Kg, Litre
    pricePerUnit: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 0 },
    description: { type: String, default: "" },
    imageUrl: { type: String, default: "" },
    imageFileName: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);
const Product = mongoose.model("Product", productSchema, "Products");

// Cart (collection: Carts)
const cartSchema = new mongoose.Schema(
  {
    buyerEmail: { type: String, required: true, unique: true },
    items: [
      {
        productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true },
        quantity: { type: Number, default: 1, min: 1 },
        farmerEmail: { type: String, required: true }, // denormalized for quick crediting
      },
    ],
  },
  { timestamps: true }
);
const Cart = mongoose.model("Cart", cartSchema, "Carts");

// Orders (collection: Orders)
const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: "Product" },
    name: String,
    unit: String,
    pricePerUnit: Number,
    quantity: Number,
    imageUrl: String,
    farmerEmail: String,
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    buyerEmail: { type: String, required: true },
    items: [orderItemSchema],
    totalAmount: { type: Number, required: true },
  },
  { timestamps: true }
);
const Order = mongoose.model("Order", orderSchema, "Orders");

// --- Reviews (collection: Reviews)
const reviewSchema = new mongoose.Schema(
  {
    buyerEmail: { type: String, required: true, index: true },
    productId:  { type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true, index: true },
    orderId:    { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true },
    rating:     { type: Number, min: 1, max: 5, required: true },
    comment:    { type: String, default: "" },
    farmerEmail: { type: String, index: true },
  },
  { timestamps: true }
);
// prevent duplicate review by same buyer for same product in same order
reviewSchema.index({ buyerEmail: 1, productId: 1, orderId: 1 }, { unique: true });

const Review = mongoose.model("Review", reviewSchema, "Reviews");

// === Profile (collection: Profiles) ===
const profileSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, index: true },

    fullName: { type: String, default: "" },
    phone: { type: String, default: "" },

    avatarUrl: { type: String, default: "" },
    avatarFileName: { type: String, default: "" },

    address: {
      line1: { type: String, default: "" },
      line2: { type: String, default: "" },
      city:  { type: String, default: "" },
      state: { type: String, default: "" },
      pincode:{ type: String, default: "" },
    },

    // Role-specific sections
    buyer: {
      preferredPaymentMethod: { type: String, default: "" },
      notes: { type: String, default: "" },
    },
    farmer: {
      farmName: { type: String, default: "" },
      farmLocation: { type: String, default: "" },
      certifications: [{ type: String }],
      upiId: { type: String, default: "" },
      bankAccountLast4: { type: String, default: "" },
      about: { type: String, default: "" },
    },
  },
  { timestamps: true }
);
const Profile = mongoose.model("Profile", profileSchema, "Profiles");

/* ------------------------------ File Upload ------------------------------ */
const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname) || "";
    const base = path
      .basename(file.originalname, ext)
      .toLowerCase()
      .replace(/\s+/g, "-")
      .replace(/[^a-z0-9\-]/g, "");
    cb(null, `${base}-${Date.now()}${ext}`);
  },
});
const upload = multer({ storage });

/* --------------------------------- Routes -------------------------------- */
// Health
app.get("/health", (_req, res) => res.json({ ok: true }));

/* ------------------------------- Auth Flow ------------------------------- */
app.post("/signup", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim();
    const password = String(req.body.password || "");
    const role = String(req.body.role || "").toLowerCase();
    if (!email || !password || !role)
      return res.status(400).json({ success: false, message: "Missing fields" });

    if (await User.findOne({ email }))
      return res.json({ success: false, message: "Email already registered" });

    await User.create({ email, password, role });

    if (role === "farmer") await FarmerDashboard.updateOne({ email }, {}, { upsert: true });
    if (role === "buyer") await BuyerDashboard.updateOne({ email }, {}, { upsert: true });

    // ✅ Ensure a Profile doc exists for this user (so UI can prefill from server)
    await Profile.updateOne(
      { email },
      {
        $setOnInsert: {
          email,
          buyer:  role === "buyer"  ? {} : undefined,
          farmer: role === "farmer" ? {} : undefined,
        },
      },
      { upsert: true }
    );

    res.json({ success: true });
  } catch (e) {
    console.error("Signup error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

app.post("/login", async (req, res) => {
  try {
    const email = String(req.body.email || "").trim();
    const password = String(req.body.password || "");
    const role = String(req.body.role || "").toLowerCase();
    if (!email || !password || !role)
      return res.status(400).json({ success: false, message: "Missing fields" });

    const user = await User.findOne({ email, password, role });
    if (!user) return res.json({ success: false, message: "Invalid credentials" });

    if (user.role === "buyer") await BuyerDashboard.updateOne({ email }, {}, { upsert: true });

    res.json({ success: true, role: user.role, email: user.email });
  } catch (e) {
    console.error("Login error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// --- Home Summary (latest products + impact counters) ---
app.get("/home/summary", async (_req, res) => {
  try {
    // Impact counters
    const [farmersJoined, productsListed, successfulTrades] = await Promise.all([
      User.countDocuments({ role: "farmer" }),
      Product.countDocuments({}),
      Order.countDocuments({}),
    ]);

    // Latest 3 unique products from Orders (by order createdAt)
    const latestAgg = await Order.aggregate([
      { $sort: { createdAt: -1 } },
      { $unwind: "$items" },
      // Keep only items that at least have a name (and usually productId)
      { $match: { "items.name": { $ne: null } } },
      {
        $project: {
          createdAt: 1,
          item: "$items",
        },
      },
      // Group by productId when present; fall back to name+farmer to avoid dupes
      {
        $group: {
          _id: {
            $ifNull: ["$item.productId", { name: "$item.name", farmerEmail: "$item.farmerEmail" }],
          },
          item: { $first: "$item" },
          createdAt: { $first: "$createdAt" },
        },
      },
      { $sort: { createdAt: -1 } },
      { $limit: 3 },
    ]);

    const latestProducts = latestAgg.map((x) => ({
      productId: x.item.productId || null,
      name: x.item.name || "Product",
      unit: x.item.unit || "",
      pricePerUnit: x.item.pricePerUnit ?? 0,
      quantity: x.item.quantity ?? 1,
      imageUrl: x.item.imageUrl || "",
      farmerEmail: x.item.farmerEmail || "",
      orderedAt: x.createdAt,
    }));

    res.json({
      success: true,
      impact: { farmersJoined, productsListed, successfulTrades },
      latestProducts,
    });
  } catch (e) {
    console.error("GET /home/summary error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

/* --------------------------- Buyer Dashboard ----------------------------- */
app.get("/buyer/:email", async (req, res) => {
  try {
    const email = String(req.params.email || "").trim();
    if (!email) return res.status(400).json({ success: false, message: "email required" });

    let dash = await BuyerDashboard.findOne({ email });
    if (!dash) dash = await BuyerDashboard.create({ email });
    res.json({ success: true, dashboard: dash });
  } catch (e) {
    console.error("Buyer dashboard fetch error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

/* --------------------------- Farmer Dashboard ---------------------------- */
app.get("/farmer/:email", async (req, res) => {
  try {
    const email = String(req.params.email || "").trim();
    let dash = await FarmerDashboard.findOne({ email });
    if (!dash) dash = await FarmerDashboard.create({ email });
    res.json({ success: true, dashboard: dash });
  } catch (e) {
    console.error("Farmer dashboard fetch error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Live metrics for the farmer
// Live metrics for the farmer (includes reviews)
// Live metrics for the farmer — ratings come from Reviews of THIS farmer's products
// ✅ FINAL: ratings from Reviews for THIS farmer's products (no farmerEmail in Reviews needed)
app.get("/farmer/metrics", async (req, res) => {
  try {
    const email = String(req.query.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ success: false, message: "email required" });

    // 1) this farmer's products
    const products = await Product.find({ email })
      .select({ _id: 1, name: 1, isActive: 1, status: 1, quantity: 1 })
      .lean();
    const productIds = products.map(p => p._id);

    const totalListings  = products.length;
    const activeListings = products.filter(p =>
      p?.isActive === true || p?.status === "active" ||
      (typeof p?.quantity === "number" && p.quantity > 0)
    ).length;

    // 2) sales
    const salesAgg = await Order.aggregate([
      { $match: { "items.farmerEmail": email } },
      { $unwind: "$items" },
      { $match: { "items.farmerEmail": email } },
      {
        $group: {
          _id: null,
          soldUnits: { $sum: { $toDouble: "$items.quantity" } },
          revenue:   { $sum: { $multiply: [{ $toDouble: "$items.quantity" }, { $toDouble: "$items.pricePerUnit" }] } },
          ordersSet: { $addToSet: "$_id" }
        }
      }
    ]);
    const sales = salesAgg[0] || { soldUnits: 0, revenue: 0, ordersSet: [] };

    // 3) ratings purely by productId
    let averageRating = 0;
    let topProduct = "N/A";

    if (productIds.length) {
      const overall = await Review.aggregate([
        { $match: { productId: { $in: productIds } } },
        { $group: { _id: null, avg: { $avg: "$rating" } } }
      ]);
      averageRating = overall[0]?.avg ? Math.round(overall[0].avg * 10) / 10 : 0;

      const best = await Review.aggregate([
        { $match: { productId: { $in: productIds } } },
        { $group: { _id: "$productId", avg: { $avg: "$rating" }, count: { $sum: 1 } } },
        { $sort: { avg: -1, count: -1 } },
        { $limit: 1 }
      ]);

      if (best[0]) {
        const prod = products.find(p => String(p._id) === String(best[0]._id));
        topProduct = prod?.name || "N/A";
      }
    }

    res.json({
      success: true,
      totalListings,
      activeListings,
      soldListings: sales.soldUnits || 0,
      totalOrders: (sales.ordersSet || []).length,
      revenue: Math.round((sales.revenue || 0) * 100) / 100,
      averageRating,
      topProduct
    });
  } catch (e) {
    console.error("GET /farmer/metrics error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// --- Replace product image ---
app.post("/products/:id/image", upload.single("image"), async (req, res) => {
  try {
    const id = req.params.id;
    const p = await Product.findById(id);
    if (!p) {
      if (req.file) fs.unlink(path.join(UPLOAD_DIR, req.file.filename), () => {});
      return res.status(404).json({ success: false, message: "Not found" });
    }
    if (!req.file) return res.status(400).json({ success: false, message: "No file" });

    // delete old file (best effort)
    if (p.imageFileName) {
      const old = path.join(UPLOAD_DIR, p.imageFileName);
      fs.access(old, fs.constants.F_OK, (err) => { if (!err) fs.unlink(old, () => {}); });
    }

    p.imageFileName = req.file.filename;
    p.imageUrl = `/uploads/${req.file.filename}`;
    await p.save();

    res.json({ success: true, product: p });
  } catch (e) {
    console.error("Replace image error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});


/* -------------------------------- Products ------------------------------- */

// CREATE product
app.post("/products", upload.single("image"), async (req, res) => {
  try {
    const {
      email = "",
      name = "",
      category = "",
      unit = "",
      pricePerUnit = "",
      quantity = "",
      description = "",
    } = req.body;

    if (!email || !name || !category || !unit || pricePerUnit === "" || quantity === "") {
      if (req.file) fs.unlink(path.join(UPLOAD_DIR, req.file.filename), () => {});
      return res.status(400).json({ success: false, message: "Missing required fields" });
    }

    const priceNum = Number(pricePerUnit);
    const qtyNum = Number(quantity);
    if (Number.isNaN(priceNum) || Number.isNaN(qtyNum) || priceNum < 0 || qtyNum < 0) {
      if (req.file) fs.unlink(path.join(UPLOAD_DIR, req.file.filename), () => {});
      return res.status(400).json({ success: false, message: "Invalid price or quantity" });
    }

    const imageFileName = req.file ? req.file.filename : "";
    const imageUrl = imageFileName ? `/uploads/${imageFileName}` : "";

    const product = await Product.create({
      email,
      name,
      category,
      unit,
      pricePerUnit: priceNum,
      quantity: qtyNum,
      description,
      imageUrl,
      imageFileName,
      isActive: true,
    });

    // dashboard counters
    await FarmerDashboard.updateOne(
      { email },
      {
        $inc: { totalListings: 1, activeListings: 1 },
        $push: {
          recentActivities: {
            action: "New Listing",
            productName: name,
            orderId: "",
            timestamp: new Date(),
          },
        },
      },
      { upsert: true }
    );

    res.json({ success: true, product });
  } catch (e) {
    console.error("Create product error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// READ list
app.get("/products", async (req, res) => {
  try {
    const { email, onlyActive } = req.query;
    const q = {};
    if (email) q.email = email;
    if (onlyActive === "true") q.isActive = true;
    const products = await Product.find(q).sort({ createdAt: -1 });
    res.json({ success: true, products });
  } catch (e) {
    console.error("List products error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// READ single
app.get("/products/:id", async (req, res) => {
  try {
    const p = await Product.findById(req.params.id);
    if (!p) return res.status(404).json({ success: false, message: "Not found" });
    res.json({ success: true, product: p });
  } catch (e) {
    console.error("Get product error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// UPDATE (price, quantity, isActive, etc.)
app.put("/products/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const patch = req.body || {};

    // Validate numeric fields if provided
    if (patch.pricePerUnit !== undefined) {
      const v = Number(patch.pricePerUnit);
      if (Number.isNaN(v) || v < 0) {
        return res.status(400).json({ success: false, message: "Invalid pricePerUnit" });
      }
      patch.pricePerUnit = v;
    }
    if (patch.quantity !== undefined) {
      const q = Number(patch.quantity);
      if (Number.isNaN(q) || q < 0) {
        return res.status(400).json({ success: false, message: "Invalid quantity" });
      }
      patch.quantity = q;
      // optional auto-activate/deactivate based on stock
      if (q === 0) patch.isActive = false;
    }

    const existing = await Product.findById(id);
    if (!existing) return res.status(404).json({ success: false, message: "Not found" });

    const wasActive = !!existing.isActive;

    // Apply update
    Object.assign(existing, patch);
    const product = await existing.save();

    // Maintain dashboard.activeListings when isActive flips
    if (patch.isActive !== undefined) {
      const nowActive = !!product.isActive;
      if (wasActive !== nowActive) {
        await FarmerDashboard.updateOne(
          { email: product.email },
          { $inc: { activeListings: nowActive ? 1 : -1 } },
          { upsert: true }
        );
      }
    }

    res.json({ success: true, product });
  } catch (e) {
    console.error("Update product error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// "DELETE" = deactivate listing (keeps record)
app.delete("/products/:id", async (req, res) => {
  try {
    const p = await Product.findById(req.params.id);
    if (!p) return res.status(404).json({ success: false, message: "Not found" });

    if (p.isActive) {
      p.isActive = false;
      await p.save();

      await FarmerDashboard.updateOne(
        { email: p.email },
        {
          $inc: { activeListings: -1 },
          $push: {
            recentActivities: {
              action: "Listing Deactivated",
              productName: p.name,
              orderId: "",
              timestamp: new Date(),
            },
          },
        },
        { upsert: true }
      );
    }
    res.json({ success: true });
  } catch (e) {
    console.error("Delete product error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

/* ---------------------------------- Cart --------------------------------- */
// Add item to cart
app.post("/cart/add", async (req, res) => {
  try {
    const { buyerEmail, productId, quantity = 1 } = req.body;
    if (!buyerEmail || !productId)
      return res.json({ success: false, message: "Missing buyerEmail or productId" });

    const product = await Product.findById(productId);
    if (!product) return res.json({ success: false, message: "Product not found" });

    const q = Math.max(1, Number(quantity || 1));
    const cart = await Cart.findOneAndUpdate(
      { buyerEmail },
      { $setOnInsert: { buyerEmail, items: [] } },
      { new: true, upsert: true }
    );

    const idx = cart.items.findIndex((i) => String(i.productId) === String(productId));
    if (idx >= 0) {
      cart.items[idx].quantity += q;
    } else {
      cart.items.push({
        productId,
        quantity: q,
        farmerEmail: product.email,
      });
    }

    await cart.save();
    res.json({ success: true, cart });
  } catch (e) {
    console.error("Cart add error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

app.get("/cart", async (req, res) => {
  try {
    const buyerEmail = String(req.query.buyerEmail || "").trim();
    if (!buyerEmail) return res.json({ success: false, message: "buyerEmail required" });
    const cart = await Cart.findOne({ buyerEmail }).populate("items.productId");
    res.json({ success: true, cart: cart || { buyerEmail, items: [] } });
  } catch (e) {
    console.error("Cart get error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

app.post("/cart/remove", async (req, res) => {
  try {
    const { buyerEmail, productId } = req.body;
    if (!buyerEmail || !productId)
      return res.json({ success: false, message: "Missing fields" });
    await Cart.updateOne({ buyerEmail }, { $pull: { items: { productId } } });
    res.json({ success: true });
  } catch (e) {
    console.error("Cart remove error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

app.post("/cart/clear", async (req, res) => {
  try {
    const { buyerEmail } = req.body;
    await Cart.updateOne({ buyerEmail }, { $set: { items: [] } });
    res.json({ success: true });
  } catch (e) {
    console.error("Cart clear error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

/* --------------------------------- Orders -------------------------------- */
app.post("/orders", async (req, res) => {
  try {
    const { buyerEmail, items } = req.body;
    if (!buyerEmail || !Array.isArray(items) || items.length === 0) {
      return res.json({ success: false, message: "Invalid order data" });
    }

    const ids = items.map((i) => i.productId);
    const products = await Product.find({ _id: { $in: ids }, isActive: true });

    let total = 0;
    const orderItems = [];
    const farmerTotals = {}; // { [farmerEmail]: { revenue, sold } }

    for (const it of items) {
      const p = products.find((pr) => String(pr._id) === String(it.productId));
      if (!p) continue;

      const qty = Math.max(1, Number(it.quantity || 1));
      const price = Number(p.pricePerUnit);
      const subtotal = price * qty;

      total += subtotal;
      orderItems.push({
        productId: p._id,
        name: p.name,
        unit: p.unit,
        pricePerUnit: price, // snapshot price at checkout
        quantity: qty,
        imageUrl: p.imageUrl,
        farmerEmail: p.email,
      });

      if (!farmerTotals[p.email]) farmerTotals[p.email] = { revenue: 0, sold: 0 };
      farmerTotals[p.email].revenue += subtotal;
      farmerTotals[p.email].sold += qty;
    }

    if (orderItems.length === 0) {
      return res.json({ success: false, message: "No valid items" });
    }

    const order = await Order.create({
      buyerEmail,
      items: orderItems,
      totalAmount: total,
    });

    // Credit farmers immediately + log activity
    await Promise.all(
      Object.entries(farmerTotals).map(([email, stats]) =>
        FarmerDashboard.updateOne(
          { email },
          {
            $inc: {
              revenue: stats.revenue,
              soldListings: stats.sold,
              orders: 1,
            },
            $push: {
              recentActivities: {
                action: "New Order (Revenue Credited)",
                productName: "Multiple Items",
                orderId: String(order._id),
                timestamp: new Date(),
              },
            },
          },
          { upsert: true }
        )
      )
    );

    // Decrement inventory and auto-deactivate at zero
    await Promise.all(
      orderItems.map(async (oi) => {
        const prod = await Product.findById(oi.productId).lean();
        if (!prod) return;
        const newQty = Math.max((prod.quantity || 0) - oi.quantity, 0);
        const update = { quantity: newQty };
        if (newQty === 0) update.isActive = false;

        await Product.updateOne({ _id: oi.productId }, { $set: update });

        await FarmerDashboard.updateOne(
          { email: prod.email },
          {
            $push: {
              recentActivities: {
                action:
                  newQty === 0
                    ? `Stock Depleted for ${prod.name}`
                    : `Quantity Updated (${prod.name}: ${newQty} left)`,
                productName: prod.name,
                orderId: String(order._id),
                timestamp: new Date(),
              },
            },
          }
        );
      })
    );

    /* ------------------ EMAILS: buyer + farmers (personalized) ------------------ */

// 0) Lookup buyer name from Profiles (fallback to email)
const buyerProfile = await Profile.findOne({ email: buyerEmail }).lean();
const buyerName = (buyerProfile?.fullName || "").trim() || buyerEmail;

// 1) Buyer email (full order)
const buyerBody = `
  <p>Hi ${buyerName},</p>
  <p>Your order <strong>#${String(order._id).slice(-6).toUpperCase()}</strong> has been placed successfully.</p>
  ${renderTable(orderItems)}
`;

const buyerHtml = wrapEmail({
  title: "Order Confirmation",
  body: buyerBody,
  totalText: `Total Amount: ${inr(total)}`,
  ctaLabel: "View My Orders",
  ctaHref: `${appBaseUrl}/buyer/orders`,
});

// 2) Farmer emails (only their items + their total) — personalized
const farmerEmails = Object.keys(farmerTotals).filter(Boolean);

const farmerMails = await Promise.all(
  farmerEmails.map(async (farmerEmail) => {
    const farmerProfile = await Profile.findOne({ email: farmerEmail }).lean();
    const farmerName = (farmerProfile?.fullName || "").trim() || farmerEmail;

    const itemsForFarmer = orderItems.filter(i => i.farmerEmail === farmerEmail);
    const farmerTotal = farmerTotals[farmerEmail]?.revenue || 0;

    const farmerBody = `
      <p>Hello ${farmerName},</p>
      <p>You have received a new order <strong>#${String(order._id).slice(-6).toUpperCase()}</strong> from <strong>${buyerName}</strong>.</p>
      ${renderTable(itemsForFarmer)}
    `;

    const farmerHtml = wrapEmail({
      title: "New Order Received",
      body: farmerBody,
      totalText: `Total due to you: ${inr(farmerTotal)}`,
      ctaLabel: "Open Seller Dashboard",
      ctaHref: `${appBaseUrl}/farmer-dashboard?orderId=${encodeURIComponent(order._id)}`,
    });

    return sendMail({
      to: farmerEmail,
      subject: `New Order Received - #${String(order._id).slice(-6).toUpperCase()}`,
      html: farmerHtml,
    });
  })
);

// 3) Send all emails (don’t fail checkout if an email fails)
const emailJobs = [
  sendMail({
    to: buyerEmail,
    subject: `Order Confirmation - #${String(order._id).slice(-6).toUpperCase()}`,
    html: buyerHtml,
  }),
  ...farmerMails,
];

await Promise.allSettled(emailJobs);

    /* ------------------------------------------------------------- */

    // optional: clear the buyer's cart here
    // await Cart.findOneAndUpdate({ buyerEmail }, { $set: { items: [] } });

    res.json({ success: true, order });
  } catch (e) {
    console.error("Order creation error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// List orders for a buyer
app.get("/orders", async (req, res) => {
  try {
    const buyerEmail = String(req.query.buyerEmail || "").trim();
    if (!buyerEmail)
      return res.status(400).json({ success: false, message: "buyerEmail required" });
    const orders = await Order.find({ buyerEmail }).sort({ createdAt: -1 });
    res.json({ success: true, orders });
  } catch (e) {
    console.error("List orders error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// Farmer-specific orders view
app.get("/farmer/orders", async (req, res) => {
  try {
    const email = String(req.query.email || "").trim();
    if (!email) return res.status(400).json({ success: false, message: "email required" });

    const raw = await Order.find({ "items.farmerEmail": email })
      .sort({ createdAt: -1 })
      .lean();

    const orders = raw.map((o) => {
      const items = (o.items || []).filter((it) => it.farmerEmail === email);
      const totalForFarmer = items.reduce(
        (sum, it) => sum + Number(it.pricePerUnit || 0) * Number(it.quantity || 0),
        0
      );
      return {
        _id: o._id,
        buyerEmail: o.buyerEmail,
        createdAt: o.createdAt,
        items: items.map((it) => ({
          name: it.name,
          unit: it.unit,
          quantity: it.quantity,
          pricePerUnit: it.pricePerUnit,
          imageUrl: it.imageUrl,
        })),
        totalForFarmer,
      };
    });

    res.json({ success: true, orders });
  } catch (e) {
    console.error("Farmer orders error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

app.post("/reviews", async (req, res) => {
  try {
    const { buyerEmail, productId, orderId, rating, comment = "" } = req.body || {};
    if (!buyerEmail || !productId || !orderId || !rating) {
      return res.status(400).json({ success: false, message: "Missing fields" });
    }
    const prod = await Product.findById(productId).select({ email: 1 }).lean();
    const farmerEmail = prod?.email || ""; // denormalize for convenience

    const r = Math.max(1, Math.min(5, Number(rating)));
    const review = await Review.findOneAndUpdate(
      { buyerEmail, productId, orderId },
      { $set: { rating: r, comment: String(comment || ""), farmerEmail } },
      { new: true, upsert: true }
    );
    res.json({ success: true, review });
  } catch (e) {
    if (e?.code === 11000) {
      return res.json({ success: false, message: "You already reviewed this item for this order." });
    }
    console.error("POST /reviews error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

app.get("/reviews/my", async (req, res) => {
  try {
    const buyerEmail = String(req.query.buyerEmail || "").trim();
    const productId  = String(req.query.productId  || "").trim();
    const orderId    = String(req.query.orderId    || "").trim();
    if (!buyerEmail || !productId || !orderId) {
      return res.status(400).json({ success: false, message: "Missing query params" });
    }
    const review = await Review.findOne({ buyerEmail, productId, orderId });
    res.json({ success: true, review });
  } catch (e) {
    console.error("GET /reviews/my error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

/* ------------------------------- Profile API ----------------------------- */
// GET profile (auto-create empty doc if not present)
// GET profile (create only if completely missing)
app.get("/profile/:email", async (req, res) => {
  try {
    const email = String(req.params.email || "").trim();
    if (!email)
      return res.status(400).json({ success: false, message: "email required" });

    // Find profile (don't overwrite)
    let profile = await Profile.findOne({ email });

    if (!profile) {
      profile = await Profile.create({ email });
    }

    // Check completeness
    const hasAllFields =
      !!profile.fullName &&
      !!profile.phone &&
      !!profile.address?.line1 &&
      !!profile.address?.city &&
      !!profile.address?.state &&
      !!profile.address?.pincode &&
      (
        (profile.buyer?.preferredPaymentMethod && profile.buyer?.notes) ||
        (profile.farmer?.farmName && profile.farmer?.farmLocation)
      );

    res.json({ success: true, profile, hasAllFields });
  } catch (e) {
    console.error("GET /profile error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// PUT profile (partial updates allowed)
app.put("/profile/:email", async (req, res) => {
  try {
    const email = String(req.params.email || "").trim();
    if (!email) return res.status(400).json({ success: false, message: "email required" });

    const payload = {};
    const { fullName, phone, address, buyer, farmer, avatarUrl } = req.body || {};

    if (typeof fullName === "string") payload.fullName = fullName;
    if (typeof phone === "string") payload.phone = phone;
    if (typeof avatarUrl === "string") payload.avatarUrl = avatarUrl;

    if (address && typeof address === "object") {
      payload.address = {
        line1: address.line1 ?? "",
        line2: address.line2 ?? "",
        city: address.city ?? "",
        state: address.state ?? "",
        pincode: address.pincode ?? "",
      };
    }
    if (buyer && typeof buyer === "object") {
      payload.buyer = {
        preferredPaymentMethod: buyer.preferredPaymentMethod ?? "",
        notes: buyer.notes ?? "",
      };
    }
    if (farmer && typeof farmer === "object") {
      payload.farmer = {
        farmName: farmer.farmName ?? "",
        farmLocation: farmer.farmLocation ?? "",
        certifications: Array.isArray(farmer.certifications) ? farmer.certifications : [],
        upiId: farmer.upiId ?? "",
        bankAccountLast4: farmer.bankAccountLast4 ?? "",
        about: farmer.about ?? "",
      };
    }

    const updated = await Profile.findOneAndUpdate(
      { email },
      { $set: payload },
      { new: true, upsert: true }
    );
    res.json({ success: true, profile: updated });
  } catch (e) {
    console.error("PUT /profile error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

// POST avatar upload (form-data key: "avatar")
app.post("/profile/:email/avatar", upload.single("avatar"), async (req, res) => {
  try {
    const email = String(req.params.email || "").trim();
    if (!email) return res.status(400).json({ success: false, message: "email required" });
    if (!req.file) return res.status(400).json({ success: false, message: "No file" });

    const avatarFileName = req.file.filename;
    const avatarUrl = `/uploads/${avatarFileName}`;

    // Delete old avatar file (best effort)
    const existing = await Profile.findOne({ email });
    if (existing?.avatarFileName && existing.avatarFileName !== avatarFileName) {
      const old = path.join(UPLOAD_DIR, existing.avatarFileName);
      fs.access(old, fs.constants.F_OK, (err) => { if (!err) fs.unlink(old, () => {}); });
    }

    const updated = await Profile.findOneAndUpdate(
      { email },
      { $set: { avatarUrl, avatarFileName } },
      { new: true, upsert: true }
    );
    res.json({ success: true, profile: updated });
  } catch (e) {
    console.error("POST /profile/avatar error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

/* ---------------------------- Profiles API ---------------------------- */
// GET /profile/:email → used by the orders page when enriched route isn’t available
app.get("/profile/:email", async (req, res) => {
  try {
    const email = String(req.params.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ success: false, message: "email required" });

    const profile = await Profile.findOne({ email });
    if (!profile) return res.status(404).json({ success: false, message: "Profile not found" });

    res.json({ success: true, profile });
  } catch (e) {
    console.error("GET /profile/:email error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

/* ----------------------------- Orders API ---------------------------- */
/**
 * Both endpoints return only the items belonging to the farmer and
 * include totalForFarmer = Σ(pricePerUnit * quantity) for those items.
 */

/* Basic version: frontend may call /profile/:email separately for names */
app.get("/farmer/orders", async (req, res) => {
  try {
    const email = String(req.query.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ success: false, message: "email required" });

    const docs = await Order.find({ "items.farmerEmail": email }).sort({ createdAt: -1 });

    const orders = docs.map(doc => {
      const o = doc.toObject();
      const items = (o.items || []).filter(it => (it.farmerEmail || "").toLowerCase() === email);
      const totalForFarmer = items.reduce(
        (sum, it) => sum + Number(it.pricePerUnit || 0) * Number(it.quantity || 0), 0
      );
      return { _id: o._id, buyerEmail: o.buyerEmail, createdAt: o.createdAt, items, totalForFarmer };
    });

    res.json({ success: true, orders });
  } catch (e) {
    console.error("GET /farmer/orders error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

/* Enriched version: merges buyer profile so name shows without extra calls */
/* Enriched orders for a farmer, with buyer profile and per-item review */
app.get("/farmer/orders/enriched", async (req, res) => {
  try {
    const email = String(req.query.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ success: false, message: "email required" });

    // Pull only this farmer's items from each order
    const base = await Order.aggregate([
      { $match: { "items.farmerEmail": email } },
      {
        $project: {
          buyerEmail: 1,
          createdAt: 1,
          items: {
            $filter: {
              input: "$items",
              as: "it",
              cond: { $eq: [{ $toLower: "$$it.farmerEmail" }, email] },
            },
          },
        },
      },
      {
        $addFields: {
          totalForFarmer: {
            $sum: {
              $map: {
                input: "$items",
                as: "it",
                in: { $multiply: ["$$it.pricePerUnit", "$$it.quantity"] },
              },
            },
          },
        },
      },
      { $sort: { createdAt: -1 } },
    ]);

    // Attach buyer profile and per-item reviews
    const orders = [];
    for (const o of base) {
      const buyer = await Profile.findOne({ email: o.buyerEmail })
        .select({ email:1, fullName:1, phone:1, avatarUrl:1, address:1 }).lean();

      // reviews for this order + buyer covering all those productIds
      const pids = (o.items || []).map(it => it.productId).filter(Boolean);
      const reviews = pids.length
        ? await Review.find({ orderId: o._id, buyerEmail: o.buyerEmail, productId: { $in: pids } })
            .select({ productId:1, rating:1, comment:1 }).lean()
        : [];

      const reviewByPid = new Map(reviews.map(r => [String(r.productId), r]));
      orders.push({
        ...o,
        buyerProfile: buyer || null,
        items: (o.items || []).map(it => ({
          ...it,
          myReview: reviewByPid.get(String(it.productId)) || null,
        })),
      });
    }

    res.json({ success: true, orders });
  } catch (e) {
    console.error("GET /farmer/orders/enriched error:", e);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

/* ------------------------------- Chat REST ------------------------------- */
// List conversations for a user with last message + unread count
app.get("/chat/peers", async (req, res) => {
  try {
    const email = String(req.query.email || "").trim().toLowerCase();
    if (!email) return res.status(400).json({ success: false, message: "email required" });

    const peers = await Chat.aggregate([
      { $match: { $or: [{ from: email }, { to: email }] } },
      {
        $project: {
          peer: { $cond: [{ $eq: ["$from", email] }, "$to", "$from"] },
          text: 1, createdAt: 1, from: 1, to: 1, readAt: 1
        }
      },
      { $sort: { createdAt: -1 } },
      {
        $group: {
          _id: "$peer",
          lastMessage: { $first: "$text" },
          lastAt:      { $first: "$createdAt" },
          lastFrom:    { $first: "$from" },
          unread: {
            $sum: {
              $cond: [
                { $and: [{ $eq: ["$to", email] }, { $eq: ["$readAt", null] }] },
                1, 0
              ]
            }
          }
        }
      },
      { $project: { _id: 0, peer: "$_id", lastMessage: 1, lastAt: 1, lastFrom: 1, unread: 1 } },
      { $sort: { lastAt: -1 } },
    ]);
    res.json({ success: true, peers });
  } catch (e) { console.error(e); res.status(500).json({ success: false }); }
});

// Paginated history (most recent first)
app.get("/chat/history", async (req, res) => {
  try {
    const email = String(req.query.email || "").trim().toLowerCase();
    const peer  = String(req.query.peer  || "").trim().toLowerCase();
    const before = req.query.before ? new Date(req.query.before) : new Date();
    const limit  = Math.min(Number(req.query.limit) || 30, 100);
    if (!email || !peer) return res.status(400).json({ success: false, message: "missing" });

    const messages = await Chat.find({
      createdAt: { $lt: before },
      $or: [
        { from: email, to: peer },
        { from: peer,  to: email },
      ]
    }).sort({ createdAt: -1 }).limit(limit);

    res.json({ success: true, messages });
  } catch (e) { console.error(e); res.status(500).json({ success: false }); }
});

// Mark all received messages from peer as read
app.post("/chat/read", async (req, res) => {
  try {
    const { email, peer } = req.body || {};
    if (!email || !peer) return res.status(400).json({ success: false, message: "missing" });
    await Chat.updateMany({ to: email, from: peer, readAt: null }, { $set: { readAt: new Date() } });
    res.json({ success: true });
  } catch (e) { console.error(e); res.status(500).json({ success: false }); }
});

// GET /chat/history?email=...&peer=...&orderId=<optional>&before&limit
app.get("/chat/history", async (req, res) => {
  try {
    const email = String(req.query.email || "").trim().toLowerCase();
    const peer  = String(req.query.peer  || "").trim().toLowerCase();
    const orderId = String(req.query.orderId || "").trim();      // <-- NEW
    const before = req.query.before ? new Date(req.query.before) : new Date();
    const limit  = Math.min(Number(req.query.limit) || 30, 100);
    if (!email || !peer) return res.status(400).json({ success: false, message: "missing" });

    const base = {
      createdAt: { $lt: before },
      $or: [
        { from: email, to: peer },
        { from: peer,  to: email },
      ],
    };
    if (orderId) base.orderId = orderId;                         // <-- NEW

    const messages = await Chat.find(base).sort({ createdAt: -1 }).limit(limit);
    res.json({ success: true, messages });
  } catch (e) { console.error(e); res.status(500).json({ success: false }); }
});

// POST /chat/read  { email, peer, orderId? }
app.post("/chat/read", async (req, res) => {
  try {
    const { email, peer, orderId } = req.body || {};
    if (!email || !peer) return res.status(400).json({ success: false, message: "missing" });
    const q = { to: email, from: peer, readAt: null };
    if (orderId) q.orderId = orderId;                            // <-- NEW
    await Chat.updateMany(q, { $set: { readAt: new Date() } });
    res.json({ success: true });
  } catch (e) { console.error(e); res.status(500).json({ success: false }); }
});


/* ------------------------------- Start App ------------------------------- */
// --- Socket.IO setup (real-time chat) ---
const http = require("http").createServer(app);
const { Server } = require("socket.io");
const io = new Server(http, {
  cors: { origin: "*", methods: ["GET", "POST"] }, // tighten in prod
});

// map: email -> socket.id(s)
const presence = new Map();

io.on("connection", (socket) => {
  // client must identify after connect
  socket.on("identify", (email) => {
    const e = String(email || "").trim().toLowerCase();
    if (!e) return;
    socket.data.email = e;
    socket.join(e); // room per user
    if (!presence.has(e)) presence.set(e, new Set());
    presence.get(e).add(socket.id);
    io.to(e).emit("presence:self", { online: true });
  });

  // send message
 socket.on("message:send", async ({ to, text, orderId }) => {
  try {
    const from = socket.data.email;
    const dest = String(to || "").trim().toLowerCase();
    const body = String(text || "").slice(0, 4000);
    const ord  = String(orderId || ""); // optional
    if (!from || !dest || !body) return;

    const msg = await Chat.create({ from, to: dest, text: body, orderId: ord });
    io.to(dest).emit("message:new", msg);
    io.to(from).emit("message:ack", msg);
  } catch (e) {
    console.error("message:send error", e);
    socket.emit("error", "Failed to send");
  }
});

  socket.on("typing", ({ to, typing }) => {
    const from = socket.data.email;
    if (!from || !to) return;
    io.to(String(to).toLowerCase()).emit("typing", { from, typing: !!typing });
  });

  socket.on("message:read", async ({ peer }) => {
    const me = socket.data.email;
    if (!me || !peer) return;
    await Chat.updateMany({ to: me, from: peer, readAt: null }, { $set: { readAt: new Date() } });
    io.to(peer).emit("read:receipt", { by: me, peer });
  });

  socket.on("disconnect", () => {
    const e = socket.data.email;
    if (e && presence.has(e)) {
      const set = presence.get(e);
      set.delete(socket.id);
      if (!set.size) {
        presence.delete(e);
        io.to(e).emit("presence:self", { online: false });
      }
    }
  });
});

// start server
http.listen(PORT, () => {
  console.log(`✅ Server + WS on http://localhost:${PORT}`);
});
