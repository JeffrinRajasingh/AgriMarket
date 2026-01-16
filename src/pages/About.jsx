// src/pages/About.js
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

export default function About() {
  const [stats, setStats] = useState({
    farmers: 0,
    buyers: 0,
    orders: 0,
  });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const res = await fetch("http://localhost:5000/home/summary");
        const data = await res.json();
        if (data.success && data.impact) {
          setStats({
            farmers: data.impact.farmersJoined || 0,
            buyers: await getBuyerCount(),
            orders: data.impact.successfulTrades || 0,
          });
        }
      } catch (err) {
        console.error("Error fetching about stats:", err);
      }
    };

    const getBuyerCount = async () => {
      try {
        const res = await fetch("http://localhost:5000/home/summary");
        const data = await res.json();
        if (data.success && data.impact) {
          const allUsers = data.impact.farmersJoined + data.impact.productsListed; // fallback logic
          return allUsers ? allUsers - data.impact.farmersJoined : 0;
        }
        return 0;
      } catch {
        return 0;
      }
    };

    fetchStats();
  }, []);

  return (
    <main className="container">
      <section className="hero" style={{ height: 380 }}>
        <div className="hero-content">
          <h1>Direct Market Access for Farmers</h1>
          <p>
            We connect local producers with buyers—fair prices, transparent trade,
            fresher food.
          </p>
          <Link className="btn btn-secondary" to="/signup">
            Become a Farmer
          </Link>
        </div>
      </section>

      <section className="features">
        <div className="feature-card">
          <img
            src="https://cdn-icons-png.flaticon.com/512/1243/1243499.png"
            alt=""
          />
          <h3>Our Mission</h3>
          <p>
            Empower farmers with tools to sell directly, cut middlemen, and increase
            income.
          </p>
        </div>
        <div className="feature-card">
          <img
            src="https://cdn-icons-png.flaticon.com/512/481/481874.png"
            alt=""
          />
          <h3>Our Approach</h3>
          <p>
            Simple listings, verified buyers, and easy communication for seamless
            trading.
          </p>
        </div>
        <div className="feature-card">
          <img
            src="https://cdn-icons-png.flaticon.com/512/3022/3022251.png"
            alt=""
          />
          <h3>Impact</h3>
          <p>
            Shorter supply chains, fresher produce, and a healthier marketplace.
          </p>
        </div>
      </section>

      <section className="stats" style={{ marginTop: 20 }}>
        <div className="stat-card">
          <h3>{stats.farmers}</h3>
          <p>Farmers onboard</p>
        </div>
        <div className="stat-card">
          <h3>{stats.buyers}</h3>
          <p>Active buyers</p>
        </div>
        <div className="stat-card">
          <h3>{stats.orders}</h3>
          <p>Monthly orders</p>
        </div>
      </section>
    </main>
  );
}
