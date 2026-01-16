// src/pages/Home.js
import { Link } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";

const API = process.env.REACT_APP_API_BASE || "http://localhost:5000";

// tiny counter hook for the "Our Impact" stats
function Counter({ target = 0, duration = 1200 }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    const start = performance.now();
    const tick = (t) => {
      const p = Math.min(1, (t - start) / duration);
      setN(Math.round(p * target));
      if (p < 1) requestAnimationFrame(tick);
    };
    const id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [target, duration]);
  return <h3 className="counter">{n}</h3>;
}

function imgSrc(url) {
  if (!url) return "";
  if (/^https?:\/\//i.test(url)) return url;
  return `${API}${url}`; // serve files like /uploads/xxxx from backend
}

export default function Home() {
  const [impact, setImpact] = useState({
    farmersJoined: 0,
    productsListed: 0,
    successfulTrades: 0,
  });
  const [latest, setLatest] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const r = await fetch(`${API}/home/summary`);
        const data = await r.json();
        if (!mounted || !data?.success) throw new Error("Failed");
        setImpact({
          farmersJoined: Number(data.impact?.farmersJoined || 0),
          productsListed: Number(data.impact?.productsListed || 0),
          successfulTrades: Number(data.impact?.successfulTrades || 0),
        });
        setLatest(Array.isArray(data.latestProducts) ? data.latestProducts : []);
      } catch (e) {
        // optional: toast/error log
        console.error("Home summary fetch failed:", e);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const placeholders = useMemo(
    () => [
      {
        name: "Fresh Tomatoes",
        pricePerUnit: 50,
        unit: "kg",
        imageUrl:
          "https://source.unsplash.com/300x200/?tomatoes",
      },
      {
        name: "Organic Wheat",
        pricePerUnit: 40,
        unit: "kg",
        imageUrl:
          "https://source.unsplash.com/300x200/?wheat",
      },
      {
        name: "Mixed Vegetables",
        pricePerUnit: 80,
        unit: "kg",
        imageUrl:
          "https://source.unsplash.com/300x200/?vegetables",
      },
    ],
    []
  );

  const productsToShow = latest.length > 0 ? latest : placeholders;

  return (
    <>
      <section className="hero">
        <div className="hero-content">
          <h1>Connecting Farmers & Buyers, Nationwide</h1>
          <p>
            AgriMarket empowers farmers to sell their produce directly to buyers — increasing profits,
            reducing middlemen, and delivering fresh goods to customers.
          </p>
          <Link to="/signup" className="btn btn-secondary">Get Started</Link>
        </div>
      </section>

      <section className="container" style={{ marginTop: 50, textAlign: "center" }}>
        <h2>Who We Are</h2>
        <p>
          We are a platform dedicated to bridging the gap between farmers and buyers, ensuring fair trade,
          transparency, and access to fresh produce.
        </p>
        <br />
        <a href="#about" className="btn btn-primary" style={{ marginTop: 20 }}>Learn More</a>
      </section>

      <section className="features container"style={{
          position: "relative",
          left:"120px",
        }}>
        <div className="feature-card">
          <img src="https://img.icons8.com/color/96/farmer.png" alt="Farmer" />
          <h3>For Farmers</h3>
          <p>Reach more buyers directly and get the best price for your produce without intermediaries.</p>
        </div>
        <div className="feature-card">
          <img src="https://img.icons8.com/color/96/market-square.png" alt="Marketplace" />
          <h3>Marketplace</h3>
          <p>Browse a wide range of fresh produce from verified farmers all across the country.</p>
        </div>
        <div className="feature-card">
          <img src="https://img.icons8.com/color/96/trust.png" alt="Trust" />
          <h3>Trust & Transparency</h3>
          <p>We ensure safe transactions, verified farmers, and transparent pricing.</p>
        </div>
      </section>

      <section className="container" style={{ marginTop: 50 }}>
        <h2 style={{ textAlign: "center" }}>Latest Products</h2>

        {loading && latest.length === 0 ? (
          <p style={{ textAlign: "center", marginTop: 12 }}>Loading fresh picks…</p>
        ) : null}

        <div className="products"style={{
                position: "relative",
                left: "150px",
              }}>
          {productsToShow.map((p, i) => (
            <div className="product-card" key={p.productId || p.name || i}>
              
              <div
                className="product-image"
                style={{
                  backgroundImage: `url('${imgSrc(p.imageUrl)}')`,
                  backgroundSize: "cover",
                  backgroundPosition: "center",
                }}
              />
              <div className="product-info">
                <h3 title={p.name}>{p.name}</h3>
                <p className="price">
                  ₹{Number(p.pricePerUnit || 0).toLocaleString("en-IN")} / {p.unit || "unit"}
                </p>
              </div>
            </div>
          ))}
        </div>

        <div style={{ textAlign: "center", marginTop: 16 }}>
          <Link to="/marketplace" className="btn btn-secondary">Browse Marketplace</Link>
        </div>
      </section>

      <section className="container" style={{ marginTop: 50, textAlign: "center" }}>
        <h2>Our Impact</h2>
        <div className="stats">
          <div className="stat-card">
            <Counter target={impact.farmersJoined} />
            <p>Farmers Joined</p>
          </div>
          <div className="stat-card">
            <Counter target={impact.productsListed} />
            <p>Products Listed</p>
          </div>
          <div className="stat-card">
            <Counter target={impact.successfulTrades} />
            <p>Successful Trades</p>
          </div>
        </div>
      </section>
    </>
  );
}