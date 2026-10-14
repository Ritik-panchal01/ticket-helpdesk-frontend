import { useState, useEffect } from "react";
import axios from "axios";
import "./App.css";

// Dynamic base URL for local development and cloud deployment
const API = axios.create({
  baseURL: "https://ticket-helpdesk-backend.onrender.com/api",
});

export default function App() {
  const [view, setView] = useState("landing");
  const [tickets, setTickets] = useState([]);

  // Auth Inputs
  const [authData, setAuthData] = useState({
    name: "",
    email: "",
    password: "",
    phone: "",
  });
  const [currentUser, setCurrentUser] = useState(null);

  // Ticket Form Inputs
  const [ticketData, setTicketData] = useState({
    title: "",
    priority: "Medium",
    description: "",
  });

  const fetchTickets = async () => {
    try {
      const res = await API.get("/tickets");
      setTickets(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, []);

  const handleAuthSubmit = async (e, type) => {
    e.preventDefault();
    if (!authData.email || !authData.password)
      return alert("Please fill in all fields!");

    try {
      if (type === "signup") {
        if (!authData.name) return alert("Name is required for signup!");
        await API.post("/register", {
          name: authData.name,
          email: authData.email,
          password: authData.password,
        });
        alert("Registration Successful! Please login.");
        setView("custLogin");
      } else {
        const res = await API.post("/login", {
          email: authData.email,
          password: authData.password,
        });
        setCurrentUser(res.data.user);
        alert("Login Successful!");
        setView("custDashboard");
      }
      setAuthData({ name: "", email: "", password: "", phone: "" });
    } catch (err) {
      alert(err.response?.data?.error || "Authentication failed!");
    }
  };

  const handleAdminLogin = (e) => {
    e.preventDefault();
    if (
      authData.email === "admin@helpdesk.com" &&
      authData.password === "admin123"
    ) {
      alert("Admin Login Successful!");
      setView("adminDashboard");
    } else {
      alert("Invalid Admin Credentials!");
    }
    setAuthData({ name: "", email: "", password: "", phone: "" });
  };

  const handleTicketSubmit = async (e) => {
    e.preventDefault();
    if (!ticketData.title || !ticketData.description)
      return alert("Fill all ticket details!");

    try {
      await API.post("/tickets", {
        name: currentUser?.name || "Customer",
        email: currentUser?.email || "customer@test.com",
        phone: authData.phone || "9876543210",
        title: ticketData.title,
        priority: ticketData.priority,
        description: ticketData.description,
      });
      alert("Ticket Submitted Successfully!");
      setTicketData({ title: "", priority: "Medium", description: "" });
      fetchTickets();
    } catch (err) {
      console.error(err);
      alert("Failed to submit ticket.");
    }
  };

  const handleStatusUpdate = async (id, currentStatus) => {
    const newStatus = currentStatus === "Resolved" ? "Open" : "Resolved";
    try {
      await API.put(`/tickets/${id}`, {
        status: newStatus,
      });
      fetchTickets();
    } catch (err) {
      console.error(err);
      alert("Failed to update status.");
    }
  };

  return (
    <div className="app-container">
      {/* 1. LANDING PAGE */}
      {view === "landing" && (
        <div className="hero-section">
          <div className="hero-card">
            <h1>🎫 Ticket Helpdesk</h1>
            <p>Select your portal to continue</p>
            <div className="hero-buttons">
              <button
                className="btn-primary"
                onClick={() => setView("custLogin")}
              >
                Customer Portal
              </button>
              <button
                className="btn-secondary"
                onClick={() => setView("adminLogin")}
              >
                Admin Portal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. CUSTOMER LOGIN */}
      {view === "custLogin" && (
        <div className="auth-container">
          <div className="auth-card">
            <h2>Customer Login</h2>
            <form onSubmit={(e) => handleAuthSubmit(e, "login")}>
              <input
                type="email"
                placeholder="Email Address"
                value={authData.email}
                onChange={(e) =>
                  setAuthData({ ...authData, email: e.target.value })
                }
                required
              />
              <input
                type="password"
                placeholder="Password"
                value={authData.password}
                onChange={(e) =>
                  setAuthData({ ...authData, password: e.target.value })
                }
                required
              />
              <button type="submit" className="btn-submit">
                Login
              </button>
            </form>
            <p className="auth-switch">
              Don't have an account?{" "}
              <span onClick={() => setView("custSignup")}>Sign Up</span>
            </p>
            <button className="btn-back" onClick={() => setView("landing")}>
              ← Back
            </button>
          </div>
        </div>
      )}

      {/* 3. CUSTOMER SIGNUP */}
      {view === "custSignup" && (
        <div className="auth-container">
          <div className="auth-card">
            <h2>Customer Sign Up</h2>
            <form onSubmit={(e) => handleAuthSubmit(e, "signup")}>
              <input
                type="text"
                placeholder="Full Name"
                value={authData.name}
                onChange={(e) =>
                  setAuthData({ ...authData, name: e.target.value })
                }
                required
              />
              <input
                type="email"
                placeholder="Email Address"
                value={authData.email}
                onChange={(e) =>
                  setAuthData({ ...authData, email: e.target.value })
                }
                required
              />
              <input
                type="password"
                placeholder="Create Password"
                value={authData.password}
                onChange={(e) =>
                  setAuthData({ ...authData, password: e.target.value })
                }
                required
              />
              <button type="submit" className="btn-submit">
                Register
              </button>
            </form>
            <p className="auth-switch">
              Already have an account?{" "}
              <span onClick={() => setView("custLogin")}>Login</span>
            </p>
            <button className="btn-back" onClick={() => setView("landing")}>
              ← Back
            </button>
          </div>
        </div>
      )}

      {/* 4. ADMIN LOGIN */}
      {view === "adminLogin" && (
        <div className="auth-container">
          <div className="auth-card">
            <h2>Admin Portal Login</h2>
            <form onSubmit={handleAdminLogin}>
              <input
                type="email"
                placeholder="Admin Email"
                value={authData.email}
                onChange={(e) =>
                  setAuthData({ ...authData, email: e.target.value })
                }
                required
              />
              <input
                type="password"
                placeholder="Admin Password"
                value={authData.password}
                onChange={(e) =>
                  setAuthData({ ...authData, password: e.target.value })
                }
                required
              />
              <button type="submit" className="btn-submit">
                Admin Login
              </button>
            </form>
            <button className="btn-back" onClick={() => setView("landing")}>
              ← Back
            </button>
          </div>
        </div>
      )}

      {/* 5. CUSTOMER DASHBOARD */}
      {view === "custDashboard" && (
        <div className="dashboard">
          <nav className="navbar">
            <span>Welcome, {currentUser?.name}</span>
            <div>
              <button
                className="btn-secondary"
                onClick={() => setView("custProfile")}
                style={{ marginRight: "10px" }}
              >
                My Profile
              </button>
              <button
                className="btn-logout"
                onClick={() => {
                  setCurrentUser(null);
                  setView("landing");
                }}
              >
                Logout
              </button>
            </div>
          </nav>
          <div className="card compact-card">
            <h3>Raise a Support Ticket</h3>
            <form onSubmit={handleTicketSubmit}>
              <input
                type="text"
                placeholder="Ticket Subject / Title"
                value={ticketData.title}
                onChange={(e) =>
                  setTicketData({ ...ticketData, title: e.target.value })
                }
                required
              />
              <select
                value={ticketData.priority}
                onChange={(e) =>
                  setTicketData({ ...ticketData, priority: e.target.value })
                }
              >
                <option value="Low">Low Priority</option>
                <option value="Medium">Medium Priority</option>
                <option value="High">High Priority</option>
              </select>
              <textarea
                placeholder="Describe your issue..."
                rows="3"
                value={ticketData.description}
                onChange={(e) =>
                  setTicketData({ ...ticketData, description: e.target.value })
                }
                required
              />
              <button type="submit" className="btn-submit">
                Submit Ticket
              </button>
            </form>
          </div>
        </div>
      )}

      {/* 6. ADMIN DASHBOARD */}
      {view === "adminDashboard" && (
        <div className="dashboard">
          <nav className="navbar">
            <span>Admin Control Center</span>
            <button
              className="btn-logout"
              onClick={() => {
                setCurrentUser(null);
                setView("landing");
              }}
            >
              Logout
            </button>
          </nav>
          <div className="container">
            <h2>All Customer Tickets</h2>
            {tickets.length === 0 ? (
              <p className="no-ticket">No tickets registered yet.</p>
            ) : (
              tickets.map((t) => (
                <div className="ticket-item" key={t.id}>
                  <h4>
                    {t.title}{" "}
                    <span
                      style={{
                        fontSize: "12px",
                        float: "right",
                        color: t.status === "Resolved" ? "#2ecc71" : "#e74c3c",
                      }}
                    >
                      {t.status || "Open"}
                    </span>
                  </h4>
                  <p>{t.description}</p>
                  <div className="ticket-info">
                    <span>👤 {t.name}</span>
                    <span>✉️ {t.email}</span>
                    <span className="priority-tag">{t.priority}</span>
                  </div>
                  <button
                    onClick={() => handleStatusUpdate(t.id, t.status || "Open")}
                    style={{
                      marginTop: "10px",
                      padding: "5px 10px",
                      cursor: "pointer",
                      background:
                        t.status === "Resolved" ? "#f39c12" : "#2ecc71",
                      color: "#fff",
                      border: "none",
                      borderRadius: "4px",
                    }}
                  >
                    {t.status === "Resolved"
                      ? "Reopen Ticket"
                      : "Mark as Resolved"}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* 7. CUSTOMER PROFILE */}
      {view === "custProfile" && (
        <div className="dashboard">
          <nav className="navbar">
            <span>Customer Profile & Tickets</span>
            <div>
              <button
                className="btn-secondary"
                onClick={() => setView("custDashboard")}
                style={{ marginRight: "10px" }}
              >
                Raise Ticket
              </button>
              <button
                className="btn-logout"
                onClick={() => {
                  setCurrentUser(null);
                  setView("landing");
                }}
              >
                Logout
              </button>
            </div>
          </nav>
          <div className="container">
            <div
              className="card"
              style={{ marginBottom: "20px", padding: "20px" }}
            >
              <h3>Profile Details</h3>
              <p>
                <strong>Name:</strong> {currentUser?.name}
              </p>
              <p>
                <strong>Email:</strong> {currentUser?.email}
              </p>
            </div>

            <h2>My Tickets</h2>
            {tickets.filter((t) => t.email === currentUser?.email).length ===
            0 ? (
              <p className="no-ticket">You haven't raised any tickets yet.</p>
            ) : (
              tickets
                .filter((t) => t.email === currentUser?.email)
                .map((t) => (
                  <div className="ticket-item" key={t.id}>
                    <h4>
                      {t.title}{" "}
                      <span
                        style={{
                          fontSize: "12px",
                          float: "right",
                          color:
                            t.status === "Resolved" ? "#2ecc71" : "#e74c3c",
                        }}
                      >
                        {t.status || "Open"}
                      </span>
                    </h4>
                    <p>{t.description}</p>
                    <div className="ticket-info">
                      <span>Priority: {t.priority}</span>
                      <span>
                        Date: {new Date(t.created_at).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
