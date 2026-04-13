const jwt = require("jsonwebtoken");

// Basic authentication middleware
module.exports = (req, res, next) => {

  const header = req.headers.authorization;

  if (!header) {
    return res.status(401).json({ message: "No token" });
  }

  const token = header.split(" ")[1];

  try {
    const decoded = jwt.verify(token, "SECRET_KEY");
    req.user = decoded;   // VERY IMPORTANT
    next();

  } catch (err) {
    res.status(401).json({ message: "Invalid token" });
  }
};

// Admin-only middleware
module.exports.requireAdmin = (req, res, next) => {
  const header = req.headers.authorization;

  if (!header) {
    return res.status(401).json({ message: "No token" });
  }

  const token = header.split(" ")[1];

  try {
    const decoded = jwt.verify(token, "SECRET_KEY");
    
    if (decoded.role !== 'admin') {
      return res.status(403).json({ message: "Admin access required" });
    }
    
    req.user = decoded;
    next();

  } catch (err) {
    res.status(401).json({ message: "Invalid token" });
  }
};

// Staff or Admin middleware
module.exports.requireStaffOrAdmin = (req, res, next) => {
  const header = req.headers.authorization;

  if (!header) {
    return res.status(401).json({ message: "No token" });
  }

  const token = header.split(" ")[1];

  try {
    const decoded = jwt.verify(token, "SECRET_KEY");
    
    if (decoded.role !== 'admin' && decoded.role !== 'staff') {
      return res.status(403).json({ message: "Staff or Admin access required" });
    }
    
    req.user = decoded;
    next();

  } catch (err) {
    res.status(401).json({ message: "Invalid token" });
  }
};
