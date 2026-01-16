// src/App.js
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Header from "./components/Header";
import Footer from "./components/Footer";

// pages
import Home from "./pages/Home";
import Login from "./pages/Login";
import Signup from "./pages/Signup";
import About from "./pages/About";
import Contact from "./pages/Contact";
import Marketplace from "./pages/Marketplace";
import FarmerDashboard from "./pages/FarmerDashboard";
import BuyerDashboard from "./pages/BuyerDashboard";
import AddProduct from "./pages/AddProduct";
import EditProduct from "./pages/EditProduct";
import BuyerOrders from "./pages/BuyerOrders";
import BuyerMessages from "./pages/BuyerMessages";
import BuyerProfile from "./pages/BuyerProfile";
import FarmerProfile from "./pages/FarmerProfile";
import Cart from "./pages/Cart";
import FarmerOrders from "./pages/FarmerOrders";
import FarmerProducts from "./pages/FarmerProducts";

export default function App() {
  return (
    <Router>
      <Header />
      <Routes>
        {/* Public */}
        <Route path="/" element={<Home />} />
        <Route path="/about" element={<About />} />
        <Route path="/marketplace" element={<Marketplace />} />
        <Route path="/contact" element={<Contact />} />
        <Route path="/login" element={<Login />} />
        <Route path="/signup" element={<Signup />} />

        {/* Dashboards */}
        <Route path="/farmer" element={<FarmerDashboard />} />
        <Route path="/buyer" element={<BuyerDashboard />} />

        {/* Farmer area */}
        <Route path="/farmer/orders" element={<FarmerOrders />} />
        <Route path="/farmer/profile" element={<FarmerProfile />} />
        <Route path="/farmer/my-products" element={<FarmerProducts />} /> {/* ✅ fixed */}

        {/* Buyer area */}
        <Route path="/buyer/orders" element={<BuyerOrders />} />
        <Route path="/buyer/messages" element={<BuyerMessages />} />
        <Route path="/buyer/profile" element={<BuyerProfile />} />
        <Route path="/buyer/cart" element={<Cart />} />

        {/* Products */}
        <Route path="/add-product" element={<AddProduct />} />
        <Route path="/edit-product" element={<EditProduct />} />
      </Routes>
      <Footer />
    </Router>
  );
}
