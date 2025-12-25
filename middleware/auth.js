import jwt from "jsonwebtoken";

export const apiAuth = (req, res, next) => {
  
  try {
    const token = req.cookies.token;
    if (!token) {
      return res.status(401).json({ success: false, message: "No token provided" });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET_KEY);
    
    // ✅ Attach full user data
    req.user = decoded;
    next();
  } catch (error) {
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
