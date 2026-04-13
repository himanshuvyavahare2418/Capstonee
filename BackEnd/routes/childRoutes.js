const express = require("express");
const router = express.Router();

const {
  createChild,
  getChildren,
  getAllChildren,
  getChildById,
  updateChild,
  updateChildVaccinations,
  deleteChild
} = require("../controller/ChildController");

// middleware (JWT auth)
const auth = require("../middleware/auth");

// POST - Add new child
router.post("/addchild", auth, createChild);

// GET - Get all children (Doctor/Admin/Staff view - all patients)
// This must come BEFORE parameterized routes to avoid matching "all" as an ID
router.get("/all", auth, getAllChildren);

// GET - Get children by parent ID
router.get("/parent/:parentId", auth, getChildren);

// GET - Get all children (alternative route for doctor)
router.get("/", auth, getChildren);

// GET - Get single child by ID (must come after /all to avoid conflict)
router.get("/getchild/:id", auth, getChildById);

router.put("/upchild/:id", auth, updateChild);

// Update child vaccinations (Doctor can mark vaccines as completed)
router.put("/vaccinations/:id", auth, updateChildVaccinations);

router.delete("/delchild/:id", auth, deleteChild);

module.exports = router;
