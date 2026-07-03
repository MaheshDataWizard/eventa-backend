import jwt from "jsonwebtoken";

export const apiAuth = (req, res, next) => {
  try {
    // 1️⃣ Try to get token from cookies
    let token = req.cookies.token;

    // 2️⃣ If no cookie, try to get from Authorization header (fallback for cross-domain)
    if (!token && req.headers.authorization) {
      const authHeader = req.headers.authorization;
      if (authHeader.startsWith("Bearer ")) {
        token = authHeader.split(" ")[1];
      }
    }

    if (!token) {
      return res.status(401).json({ success: false, message: "No token provided" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);

    // ✅ Attach full user data
    req.user = decoded;
    next();
  } catch (error) {
    console.error("Auth error:", error.message);
    return res.status(401).json({ success: false, message: "Invalid token" });
  }
};

// ✅ Photographer-only middleware
export const photographerAuth = (req, res, next) => {
  if (req.user.role !== "photographer") {
    return res.status(403).json({ success: false, message: "Photographer access only" });
  }
  next();
};

// Admin-only middleware
export const adminAuth = (req, res, next) => {
  if (req.user.role !== "admin") {
    return res.status(403).json({ success: false, message: "Admin access only" });
  }
  next();
};
