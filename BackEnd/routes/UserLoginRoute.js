const router = require("express").Router();
const userCtrl = require("../controller/UserLoginController");
const auth = require("../middleware/auth");

// User Authentication (no auth needed)
router.post("/signup", userCtrl.userSignup);
router.post("/login", userCtrl.userLogin);
router.get("/count", userCtrl.countUsers);

// User List & Search (no auth needed)
router.get("/", userCtrl.getUsers);
router.get("/getall", userCtrl.getUsers);
router.get("/search", userCtrl.searchUsers);

// Admin Routes (Protected) - must be before /:id
router.get("/users", auth, userCtrl.getAllUsers);
router.get("/users/:id", auth, userCtrl.getUserById);

// User Profile - Get user by ID (Protected)
router.get("/:id", auth, userCtrl.getUserById);

// User Update
router.put("/:id", auth, userCtrl.updateUser);

// Admin Delete
router.delete("/:id", auth, userCtrl.deleteUser);

module.exports = router;

