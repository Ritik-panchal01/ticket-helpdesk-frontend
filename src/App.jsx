import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import "./App.css";

const API = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://localhost:5000/api",
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem("helpdesk_token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

const PRODUCT_CATEGORIES = [
  "Electronics",
  "Home Appliances",
  "Smartphones & Tablets",
  "Laptops & Computers",
  "Audio & Wearables",
  "Kitchen Appliances",
  "Networking & Accessories",
  "Other",
];

const ISSUE_CATEGORIES = [
  "Hardware Defect",
  "Power / Charging Issue",
  "Display / Screen Problem",
  "Software / App Glitch",
  "Connectivity / Wi-Fi / Bluetooth",
  "Damaged on Arrival",
  "Billing / Warranty Mismatch",
  "Other",
];

const INITIAL_TICKET_FORM = {
  customer_name: "",
  customer_email: "",
  customer_phone: "",
  product_name: "",
  product_category: "Electronics",
  product_brand: "",
  product_model: "",
  serial_number: "",
  purchase_date: "",
  purchase_price: "",
  purchase_source: "Online",
  store_or_website: "",
  warranty_status: "In Warranty",
  warranty_expiry: "",
  invoice_url: "",
  title: "",
  issue_category: "Hardware Defect",
  problem_start_date: "",
  priority: "Medium",
  problem_image_url: "",
  description: "",
};

export default function App() {
  const [view, setView] = useState("landing");
  const [previousView, setPreviousView] = useState("custDashboard");
  const [currentUser, setCurrentUser] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [selectedTicketDetail, setSelectedTicketDetail] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");

  const [authData, setAuthData] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [forgotData, setForgotData] = useState({
    email: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [ticketForm, setTicketForm] = useState(INITIAL_TICKET_FORM);
  const [resolutionDrafts, setResolutionDrafts] = useState({});

  const logout = useCallback(() => {
    localStorage.removeItem("helpdesk_token");
    setCurrentUser(null);
    setTickets([]);
    setAnalytics(null);
    setSelectedTicketDetail(null);
    setStatusFilter("All");
    setSearchQuery("");
    setShowPassword(false);
    setView("landing");
  }, []);

  const loadTicketsAndAnalytics = useCallback(
    async (userObj) => {
      const token = localStorage.getItem("helpdesk_token");
      if (!token || !userObj) return;

      setLoading(true);
      try {
        const ticketsRes = await API.get("/tickets");
        if (!localStorage.getItem("helpdesk_token")) return;

        const list = Array.isArray(ticketsRes.data) ? ticketsRes.data : [];
        setTickets(list);

        const initialDrafts = {};
        list.forEach((t) => {
          initialDrafts[t.id] = {
            status: t.status || "Open",
            admin_remarks: t.admin_remarks || "",
            resolution_description: t.resolution_description || "",
          };
        });
        setResolutionDrafts(initialDrafts);

        if (userObj.role === "admin" || userObj.role === "staff") {
          const analyticsRes = await API.get("/analytics/overview");
          if (!localStorage.getItem("helpdesk_token")) return;
          setAnalytics(analyticsRes.data);
        }
      } catch (err) {
        if (err.response?.status === 401) {
          logout();
        } else {
          console.error("Error loading tickets:", err);
        }
      } finally {
        setLoading(false);
      }
    },
    [logout],
  );

  useEffect(() => {
    const token = localStorage.getItem("helpdesk_token");
    if (!token) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await API.get("/auth/me");
        if (cancelled || !localStorage.getItem("helpdesk_token")) return;

        const user = res.data.user;
        setCurrentUser(user);
        setTicketForm((prev) => ({
          ...prev,
          customer_name: user.name || "",
          customer_email: user.email || "",
        }));
        setView(
          user.role === "admin" || user.role === "staff"
            ? "adminDashboard"
            : "custDashboard",
        );
        await loadTicketsAndAnalytics(user);
      } catch {
        localStorage.removeItem("helpdesk_token");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [loadTicketsAndAnalytics]);

  const handleAuthSubmit = async (e, type, expectedPortal = "customer") => {
    e.preventDefault();
    if (!authData.email || !authData.password) {
      return alert("Please enter both email and password.");
    }

    setSubmitting(true);
    try {
      if (type === "signup") {
        if (!authData.name.trim()) {
          return alert("Full name is required for sign up.");
        }
        await API.post("/auth/register", {
          name: authData.name.trim(),
          email: authData.email.trim(),
          password: authData.password,
        });
        alert("Registration successful! Please log in.");
        setAuthData({ name: "", email: "", password: "" });
        setShowPassword(false);
        setView("custLogin");
        return;
      }

      const res = await API.post("/auth/login", {
        email: authData.email.trim(),
        password: authData.password,
      });

      const { token, user } = res.data;
      if (
        expectedPortal === "admin" &&
        user.role !== "admin" &&
        user.role !== "staff"
      ) {
        return alert("This account does not have Admin/Staff access.");
      }

      localStorage.setItem("helpdesk_token", token);
      setCurrentUser(user);
      setTicketForm((prev) => ({
        ...prev,
        customer_name: user.name || "",
        customer_email: user.email || "",
      }));
      setAuthData({ name: "", email: "", password: "" });
      setShowPassword(false);

      const nextView =
        user.role === "admin" || user.role === "staff"
          ? "adminDashboard"
          : "custDashboard";
      setView(nextView);
      await loadTicketsAndAnalytics(user);
    } catch (err) {
      alert(
        err.response?.data?.error ||
          err.response?.data?.message ||
          "Authentication failed.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    if (!forgotData.email.trim() || !forgotData.newPassword) {
      return alert("Please enter your registered email and new password.");
    }
    if (forgotData.newPassword !== forgotData.confirmPassword) {
      return alert("New password and confirm password do not match.");
    }

    setSubmitting(true);
    try {
      const res = await API.post("/auth/forgot-password", {
        email: forgotData.email.trim(),
        newPassword: forgotData.newPassword,
      });
      alert(res.data?.message || "Password reset successful! Please log in.");
      setForgotData({ email: "", newPassword: "", confirmPassword: "" });
      setShowPassword(false);
      setView("custLogin");
    } catch (err) {
      alert(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Failed to reset password.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleTicketSubmit = async (e) => {
    e.preventDefault();
    if (!ticketForm.title.trim() || !ticketForm.description.trim()) {
      return alert("Please enter a complaint summary title and description.");
    }

    setSubmitting(true);
    try {
      const payload = {
        ...ticketForm,
        category:
          ticketForm.product_category || ticketForm.issue_category || "General",
        customer_name: ticketForm.customer_name || currentUser?.name || "",
        customer_email: ticketForm.customer_email || currentUser?.email || "",
      };

      const res = await API.post("/tickets", payload);
      const createdRef = res.data?.ticket?.ticket_ref;
      alert(
        createdRef
          ? `Ticket created successfully! Reference ID: ${createdRef}`
          : "Ticket created successfully!",
      );

      setTicketForm({
        ...INITIAL_TICKET_FORM,
        customer_name: currentUser?.name || "",
        customer_email: currentUser?.email || "",
      });
      await loadTicketsAndAnalytics(currentUser);
    } catch (err) {
      alert(err.response?.data?.error || "Failed to submit support ticket.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenTicketDetail = async (ticketId, fromView = view) => {
    try {
      const res = await API.get(`/tickets/${ticketId}`);
      setSelectedTicketDetail(res.data);
      setPreviousView(fromView);
      setView("ticketDetail");
    } catch (err) {
      alert(err.response?.data?.error || "Unable to fetch ticket details.");
    }
  };

  const handleAdminTicketSave = async (ticketId) => {
    const draft = resolutionDrafts[ticketId];
    if (!draft) return;

    setSubmitting(true);
    try {
      await API.patch(`/tickets/${ticketId}`, {
        status: draft.status,
        admin_remarks: draft.admin_remarks,
        resolution_description: draft.resolution_description,
      });
      alert("Ticket updated successfully.");
      await loadTicketsAndAnalytics(currentUser);
      if (selectedTicketDetail?.ticket?.id === ticketId) {
        const res = await API.get(`/tickets/${ticketId}`);
        setSelectedTicketDetail(res.data);
      }
    } catch (err) {
      alert(err.response?.data?.error || "Failed to update ticket.");
    } finally {
      setSubmitting(false);
    }
  };

  const filteredTickets = tickets.filter((t) => {
    const matchesStatus =
      statusFilter === "All" || (t.status || "Open") === statusFilter;
    const q = searchQuery.trim().toLowerCase();
    if (!q) return matchesStatus;

    const hay = [
      t.ticket_ref,
      t.title,
      t.product_name,
      t.product_category,
      t.product_brand,
      t.product_model,
      t.serial_number,
      t.customer_name || t.name,
      t.customer_email || t.email,
      t.issue_category,
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return matchesStatus && hay.includes(q);
  });

  const detailTicket =
    selectedTicketDetail?.ticket || selectedTicketDetail || null;
  const detailLogs = Array.isArray(selectedTicketDetail?.logs)
    ? selectedTicketDetail.logs
    : [];

  return (
    <div className="app-container">
      {view === "landing" && (
        <div className="hero-section">
          <div className="hero-card">
            <span className="badge-pill">Helpdesk Suite</span>
            <h1>Product Support Helpdesk</h1>
            <p>
              Product registration, warranty &amp; complaint resolution portal
            </p>
            <div className="hero-buttons">
              <button
                className="btn-primary"
                onClick={() => {
                  setShowPassword(false);
                  setView("custLogin");
                }}
              >
                Customer Portal
              </button>
              <button
                className="btn-secondary"
                onClick={() => {
                  setShowPassword(false);
                  setView("adminLogin");
                }}
              >
                Admin / Staff Portal
              </button>
            </div>
          </div>
        </div>
      )}

      {view === "custLogin" && (
        <div className="auth-container">
          <div className="auth-card">
            <h2>Customer Login</h2>
            <form onSubmit={(e) => handleAuthSubmit(e, "login", "customer")}>
              <input
                type="email"
                placeholder="Email Address"
                value={authData.email}
                onChange={(e) =>
                  setAuthData({ ...authData, email: e.target.value })
                }
                required
              />
              <div className="password-field">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  value={authData.password}
                  onChange={(e) =>
                    setAuthData({ ...authData, password: e.target.value })
                  }
                  required
                />
                <button
                  type="button"
                  className="btn-eye"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "🙈" : "👁️"}
                </button>
              </div>
              <button
                type="submit"
                className="btn-submit"
                disabled={submitting}
              >
                {submitting ? "Logging in..." : "Login"}
              </button>
            </form>
            <p className="auth-switch">
              <span
                onClick={() => {
                  setShowPassword(false);
                  setView("forgotPassword");
                }}
              >
                Forgot Password?
              </span>
            </p>
            <p className="auth-switch">
              Don&apos;t have an account?{" "}
              <span onClick={() => setView("custSignup")}>Sign Up</span>
            </p>
            <button className="btn-back" onClick={() => setView("landing")}>
              &larr; Back
            </button>
          </div>
        </div>
      )}

      {view === "forgotPassword" && (
        <div className="auth-container">
          <div className="auth-card">
            <h2>Reset Password</h2>
            <form onSubmit={handleForgotPassword}>
              <input
                type="email"
                placeholder="Registered Email Address"
                value={forgotData.email}
                onChange={(e) =>
                  setForgotData({ ...forgotData, email: e.target.value })
                }
                required
              />
              <div className="password-field">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="New Password (min 6 chars)"
                  value={forgotData.newPassword}
                  onChange={(e) =>
                    setForgotData({
                      ...forgotData,
                      newPassword: e.target.value,
                    })
                  }
                  required
                />
                <button
                  type="button"
                  className="btn-eye"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "🙈" : "👁️"}
                </button>
              </div>
              <div className="password-field">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Confirm New Password"
                  value={forgotData.confirmPassword}
                  onChange={(e) =>
                    setForgotData({
                      ...forgotData,
                      confirmPassword: e.target.value,
                    })
                  }
                  required
                />
                <button
                  type="button"
                  className="btn-eye"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "🙈" : "👁️"}
                </button>
              </div>
              <button
                type="submit"
                className="btn-submit"
                disabled={submitting}
              >
                {submitting ? "Updating..." : "Reset Password"}
              </button>
            </form>
            <button
              className="btn-back"
              onClick={() => {
                setShowPassword(false);
                setView("custLogin");
              }}
            >
              &larr; Back to Login
            </button>
          </div>
        </div>
      )}

      {view === "custSignup" && (
        <div className="auth-container">
          <div className="auth-card">
            <h2>Customer Sign Up</h2>
            <form onSubmit={(e) => handleAuthSubmit(e, "signup", "customer")}>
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
              <div className="password-field">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Create Password"
                  value={authData.password}
                  onChange={(e) =>
                    setAuthData({ ...authData, password: e.target.value })
                  }
                  required
                />
                <button
                  type="button"
                  className="btn-eye"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "🙈" : "👁️"}
                </button>
              </div>
              <button
                type="submit"
                className="btn-submit"
                disabled={submitting}
              >
                {submitting ? "Registering..." : "Register"}
              </button>
            </form>
            <p className="auth-switch">
              Already have an account?{" "}
              <span onClick={() => setView("custLogin")}>Login</span>
            </p>
            <button className="btn-back" onClick={() => setView("landing")}>
              &larr; Back
            </button>
          </div>
        </div>
      )}

      {view === "adminLogin" && (
        <div className="auth-container">
          <div className="auth-card">
            <h2>Admin / Staff Login</h2>
            <form onSubmit={(e) => handleAuthSubmit(e, "login", "admin")}>
              <input
                type="email"
                placeholder="Admin / Staff Email"
                value={authData.email}
                onChange={(e) =>
                  setAuthData({ ...authData, email: e.target.value })
                }
                required
              />
              <div className="password-field">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  value={authData.password}
                  onChange={(e) =>
                    setAuthData({ ...authData, password: e.target.value })
                  }
                  required
                />
                <button
                  type="button"
                  className="btn-eye"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? "🙈" : "👁️"}
                </button>
              </div>
              <button
                type="submit"
                className="btn-submit"
                disabled={submitting}
              >
                {submitting ? "Signing in..." : "Sign In"}
              </button>
            </form>
            <button className="btn-back" onClick={() => setView("landing")}>
              &larr; Back
            </button>
          </div>
        </div>
      )}

      {view === "custDashboard" && (
        <div className="dashboard">
          <nav className="navbar">
            <div className="nav-brand">
              <strong>Helpdesk Portal</strong>
              <span>Welcome, {currentUser?.name}</span>
            </div>
            <div className="nav-actions">
              <button
                className="btn-nav"
                onClick={() => {
                  setStatusFilter("All");
                  setSearchQuery("");
                  setView("custProfile");
                  loadTicketsAndAnalytics(currentUser);
                }}
              >
                Profile &amp; My Tickets ({tickets.length})
              </button>
              <button className="btn-logout" onClick={logout}>
                Logout
              </button>
            </div>
          </nav>

          <div className="container">
            <div className="card ticket-form-card">
              <div className="form-header">
                <h3>Raise a Product Support Ticket</h3>
                <p>
                  Fill in the product, warranty, and issue details below so our
                  team can assist you quickly.
                </p>
              </div>

              <form onSubmit={handleTicketSubmit}>
                <h4>1. Customer Contact</h4>
                <div className="form-grid form-grid-3">
                  <div className="field-group">
                    <label>Customer Full Name</label>
                    <input
                      type="text"
                      placeholder="Customer Full Name"
                      value={ticketForm.customer_name}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          customer_name: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label>Customer Email</label>
                    <input
                      type="email"
                      placeholder="Customer Email"
                      value={ticketForm.customer_email}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          customer_email: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label>Phone Number</label>
                    <input
                      type="tel"
                      placeholder="10-digit mobile number"
                      value={ticketForm.customer_phone}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          customer_phone: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                <h4>2. Product Details</h4>
                <div className="form-grid form-grid-2">
                  <div className="field-group">
                    <label>Product Name</label>
                    <input
                      type="text"
                      placeholder="e.g., Split AC 1.5 Ton, OLED TV"
                      value={ticketForm.product_name}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          product_name: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label>Product Category</label>
                    <select
                      value={ticketForm.product_category}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          product_category: e.target.value,
                        })
                      }
                    >
                      {PRODUCT_CATEGORIES.map((category) => (
                        <option key={category} value={category}>
                          {category}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-grid form-grid-3">
                  <div className="field-group">
                    <label>Brand</label>
                    <input
                      type="text"
                      placeholder="Brand name"
                      value={ticketForm.product_brand}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          product_brand: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label>Model Number</label>
                    <input
                      type="text"
                      placeholder="Model number"
                      value={ticketForm.product_model}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          product_model: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label>Serial Number / IMEI</label>
                    <input
                      type="text"
                      placeholder="Serial number or IMEI"
                      value={ticketForm.serial_number}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          serial_number: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                <h4>3. Purchase &amp; Warranty Details</h4>
                <div className="form-grid form-grid-3">
                  <div className="field-group">
                    <label>Purchase Date</label>
                    <input
                      type="date"
                      value={ticketForm.purchase_date}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          purchase_date: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label>Purchase Price</label>
                    <input
                      type="number"
                      step="0.01"
                      placeholder="e.g., 24999"
                      value={ticketForm.purchase_price}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          purchase_price: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label>Purchase Channel</label>
                    <select
                      value={ticketForm.purchase_source}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          purchase_source: e.target.value,
                        })
                      }
                    >
                      <option value="Online">Online</option>
                      <option value="Retail Store">Retail Store</option>
                      <option value="Authorized Dealer">
                        Authorized Dealer
                      </option>
                    </select>
                  </div>
                </div>

                <div className="form-grid form-grid-3">
                  <div className="field-group">
                    <label>Store or Website Name</label>
                    <input
                      type="text"
                      placeholder="Store or website name"
                      value={ticketForm.store_or_website}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          store_or_website: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label>Warranty Status</label>
                    <select
                      value={ticketForm.warranty_status}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          warranty_status: e.target.value,
                        })
                      }
                    >
                      <option value="In Warranty">In Warranty</option>
                      <option value="Out of Warranty">Out of Warranty</option>
                      <option value="Extended Warranty">
                        Extended Warranty
                      </option>
                      <option value="Unknown">Unknown</option>
                    </select>
                  </div>
                  <div className="field-group">
                    <label>Warranty Expiry</label>
                    <input
                      type="date"
                      value={ticketForm.warranty_expiry}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          warranty_expiry: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label>Invoice / Bill URL (optional)</label>
                  <input
                    type="url"
                    placeholder="https://..."
                    value={ticketForm.invoice_url}
                    onChange={(e) =>
                      setTicketForm({
                        ...ticketForm,
                        invoice_url: e.target.value,
                      })
                    }
                  />
                </div>

                <h4>4. Complaint &amp; Issue Details</h4>
                <div className="form-grid form-grid-2">
                  <div className="field-group">
                    <label>Issue Subject / Title *</label>
                    <input
                      type="text"
                      placeholder="Short summary of the issue"
                      value={ticketForm.title}
                      onChange={(e) =>
                        setTicketForm({ ...ticketForm, title: e.target.value })
                      }
                      required
                    />
                  </div>
                  <div className="field-group">
                    <label>Issue Category *</label>
                    <select
                      value={ticketForm.issue_category}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          issue_category: e.target.value,
                        })
                      }
                    >
                      {ISSUE_CATEGORIES.map((issue) => (
                        <option key={issue} value={issue}>
                          {issue}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="form-grid form-grid-3">
                  <div className="field-group">
                    <label>Problem Started On</label>
                    <input
                      type="date"
                      value={ticketForm.problem_start_date}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          problem_start_date: e.target.value,
                        })
                      }
                    />
                  </div>
                  <div className="field-group">
                    <label>Priority</label>
                    <select
                      value={ticketForm.priority}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          priority: e.target.value,
                        })
                      }
                    >
                      <option value="Low">Low Priority</option>
                      <option value="Medium">Medium Priority</option>
                      <option value="High">High Priority</option>
                    </select>
                  </div>
                  <div className="field-group">
                    <label>Problem Photo URL (optional)</label>
                    <input
                      type="url"
                      placeholder="https://..."
                      value={ticketForm.problem_image_url}
                      onChange={(e) =>
                        setTicketForm({
                          ...ticketForm,
                          problem_image_url: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                <div className="field-group">
                  <label>Describe the Issue in Detail *</label>
                  <textarea
                    placeholder="Describe the issue in detail..."
                    rows="4"
                    value={ticketForm.description}
                    onChange={(e) =>
                      setTicketForm({
                        ...ticketForm,
                        description: e.target.value,
                      })
                    }
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="btn-submit"
                  disabled={submitting}
                >
                  {submitting ? "Submitting..." : "Submit Support Ticket"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {view === "custProfile" && (
        <div className="dashboard">
          <nav className="navbar">
            <div className="nav-brand">
              <strong>Profile &amp; My Tickets</strong>
              <span>{currentUser?.name}</span>
            </div>
            <div className="nav-actions">
              <button
                className="btn-nav"
                onClick={() => setView("custDashboard")}
              >
                &larr; Raise Ticket
              </button>
              <button className="btn-logout" onClick={logout}>
                Logout
              </button>
            </div>
          </nav>

          <div className="container">
            <div className="card">
              <h3>Customer Profile</h3>
              <div className="ticket-info">
                <span>
                  <strong>Name:</strong> {currentUser?.name || "—"}
                </span>
                <span>
                  <strong>Email:</strong> {currentUser?.email || "—"}
                </span>
                <span>
                  <strong>Total Tickets:</strong> {tickets.length}
                </span>
              </div>
            </div>

            <div className="filter-bar">
              <input
                type="text"
                placeholder="Search by Ticket ID, product, serial, issue..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All Statuses</option>
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
                <option value="Closed">Closed</option>
              </select>
            </div>

            {loading ? (
              <p>Loading your tickets...</p>
            ) : filteredTickets.length === 0 ? (
              <p className="no-ticket">No tickets found.</p>
            ) : (
              filteredTickets.map((t) => (
                <div className="ticket-item" key={t.id}>
                  <h4>
                    <span>
                      {t.ticket_ref ? `[${t.ticket_ref}] ` : ""}
                      {t.title}
                    </span>
                    <span className="status-pill">{t.status || "Open"}</span>
                  </h4>
                  <p>{t.description}</p>
                  <div className="ticket-info">
                    <span>
                      <strong>Product:</strong>{" "}
                      {[t.product_brand, t.product_name, t.product_model]
                        .filter(Boolean)
                        .join(" ") || "—"}
                    </span>
                    <span>
                      <strong>Priority:</strong> {t.priority || "Medium"}
                    </span>
                    <span>
                      <strong>Warranty:</strong>{" "}
                      {t.warranty_status || "Unknown"}
                    </span>
                  </div>
                  <div className="ticket-actions">
                    <button
                      className="btn-nav"
                      onClick={() =>
                        handleOpenTicketDetail(t.id, "custProfile")
                      }
                    >
                      View Details &amp; Logs
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {view === "adminDashboard" && (
        <div className="dashboard">
          <nav className="navbar">
            <div className="nav-brand">
              <strong>Admin Control Center</strong>
              <span>
                {currentUser?.name} ({currentUser?.role})
              </span>
            </div>
            <div className="nav-actions">
              <button className="btn-logout" onClick={logout}>
                Logout
              </button>
            </div>
          </nav>

          <div className="container">
            {analytics?.summary && (
              <div className="stats-grid">
                <div className="stat-card">
                  <strong>{analytics.summary.total_tickets}</strong>
                  <span>Total Tickets</span>
                </div>
                <div className="stat-card">
                  <strong>{analytics.summary.open_tickets}</strong>
                  <span>Open</span>
                </div>
                <div className="stat-card">
                  <strong>{analytics.summary.resolved_tickets}</strong>
                  <span>Resolved</span>
                </div>
                <div className="stat-card">
                  <strong>{analytics.summary.total_customers}</strong>
                  <span>Customers</span>
                </div>
                <div className="stat-card">
                  <strong>
                    {analytics.summary.avg_resolution_hours ?? "—"}
                  </strong>
                  <span>Avg Resolution (hrs)</span>
                </div>
              </div>
            )}

            <div className="filter-bar">
              <input
                type="text"
                placeholder="Search by Ticket ID, product, serial, customer..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="All">All Statuses</option>
                <option value="Open">Open</option>
                <option value="In Progress">In Progress</option>
                <option value="Resolved">Resolved</option>
                <option value="Closed">Closed</option>
              </select>
            </div>

            {loading ? (
              <p>Loading tickets...</p>
            ) : filteredTickets.length === 0 ? (
              <p className="no-ticket">No matching tickets found.</p>
            ) : (
              filteredTickets.map((t) => {
                const draft = resolutionDrafts[t.id] || {
                  status: t.status || "Open",
                  admin_remarks: t.admin_remarks || "",
                  resolution_description: t.resolution_description || "",
                };

                return (
                  <div className="ticket-item" key={t.id}>
                    <h4>
                      <span>
                        {t.ticket_ref ? `[${t.ticket_ref}] ` : ""}
                        {t.title}
                      </span>
                      <span className="status-pill">{t.status || "Open"}</span>
                    </h4>
                    <p>{t.description}</p>
                    <div className="ticket-info">
                      <span>
                        <strong>Customer:</strong>{" "}
                        {t.customer_name || t.name || "—"} (
                        {t.customer_email || t.email || "—"})
                      </span>
                      <span>
                        <strong>Product:</strong>{" "}
                        {[t.product_brand, t.product_name, t.product_model]
                          .filter(Boolean)
                          .join(" ") || "—"}
                      </span>
                      <span>
                        <strong>Assigned Staff:</strong>{" "}
                        {t.staff_name || "Unassigned"}
                      </span>
                    </div>

                    <div className="form-grid form-grid-3">
                      <div className="field-group">
                        <label>Status</label>
                        <select
                          value={draft.status}
                          onChange={(e) =>
                            setResolutionDrafts((prev) => ({
                              ...prev,
                              [t.id]: { ...draft, status: e.target.value },
                            }))
                          }
                        >
                          <option value="Open">Open</option>
                          <option value="In Progress">In Progress</option>
                          <option value="Resolved">Resolved</option>
                          <option value="Closed">Closed</option>
                        </select>
                      </div>
                      <div className="field-group">
                        <label>Admin Remarks</label>
                        <input
                          type="text"
                          value={draft.admin_remarks}
                          onChange={(e) =>
                            setResolutionDrafts((prev) => ({
                              ...prev,
                              [t.id]: {
                                ...draft,
                                admin_remarks: e.target.value,
                              },
                            }))
                          }
                        />
                      </div>
                      <div className="field-group">
                        <label>Resolution Notes</label>
                        <input
                          type="text"
                          value={draft.resolution_description}
                          onChange={(e) =>
                            setResolutionDrafts((prev) => ({
                              ...prev,
                              [t.id]: {
                                ...draft,
                                resolution_description: e.target.value,
                              },
                            }))
                          }
                        />
                      </div>
                    </div>

                    <div className="ticket-actions">
                      <button
                        className="btn-submit"
                        disabled={submitting}
                        onClick={() => handleAdminTicketSave(t.id)}
                      >
                        {submitting ? "Saving..." : "Save Update"}
                      </button>
                      <button
                        className="btn-nav"
                        onClick={() =>
                          handleOpenTicketDetail(t.id, "adminDashboard")
                        }
                      >
                        Details &amp; Logs
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {view === "ticketDetail" && detailTicket && (
        <div className="dashboard">
          <nav className="navbar">
            <div className="nav-brand">
              <strong>
                {detailTicket.ticket_ref ? `[${detailTicket.ticket_ref}] ` : ""}
                {detailTicket.title}
              </strong>
              <span>Status: {detailTicket.status || "Open"}</span>
            </div>
            <div className="nav-actions">
              <button className="btn-nav" onClick={() => setView(previousView)}>
                &larr; Back
              </button>
              <button className="btn-logout" onClick={logout}>
                Logout
              </button>
            </div>
          </nav>

          <div className="container">
            <div className="card">
              <h3>Ticket Details</h3>
              <p>{detailTicket.description}</p>
              <div className="ticket-info">
                <span>
                  <strong>Customer:</strong>{" "}
                  {detailTicket.customer_name || detailTicket.name || "—"}
                </span>
                <span>
                  <strong>Email:</strong>{" "}
                  {detailTicket.customer_email || detailTicket.email || "—"}
                </span>
                <span>
                  <strong>Phone:</strong>{" "}
                  {detailTicket.customer_phone || detailTicket.phone || "—"}
                </span>
                <span>
                  <strong>Product:</strong>{" "}
                  {[
                    detailTicket.product_brand,
                    detailTicket.product_name,
                    detailTicket.product_model,
                  ]
                    .filter(Boolean)
                    .join(" ") || "—"}
                </span>
                <span>
                  <strong>Serial / IMEI:</strong>{" "}
                  {detailTicket.serial_number || "—"}
                </span>
                <span>
                  <strong>Warranty:</strong>{" "}
                  {detailTicket.warranty_status || "Unknown"}
                </span>
                <span>
                  <strong>Assigned Staff:</strong>{" "}
                  {detailTicket.staff_name || "Unassigned"}
                </span>
              </div>

              {detailTicket.admin_remarks && (
                <p>
                  <strong>Admin Remarks:</strong> {detailTicket.admin_remarks}
                </p>
              )}
              {detailTicket.resolution_description && (
                <p>
                  <strong>Resolution:</strong>{" "}
                  {detailTicket.resolution_description}
                </p>
              )}

              <h4>Activity Logs</h4>
              {detailLogs.length === 0 ? (
                <p>No activity logs available.</p>
              ) : (
                <ul>
                  {detailLogs.map((log) => (
                    <li key={log.id}>
                      <strong>{log.action}</strong>{" "}
                      {log.performed_by_name
                        ? `— ${log.performed_by_name}`
                        : ""}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
