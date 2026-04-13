const router = require("express").Router();
const stockCtrl = require("../controller/VaccineStockController");

// Get all vaccine stock
router.get("/", stockCtrl.getAllStock);

// Seed initial stock data
router.post("/seed", stockCtrl.seedStock);

// Add new vaccine stock
router.post("/", stockCtrl.addStock);

// Get single stock
router.get("/:id", stockCtrl.getStockById);

// Update stock
router.put("/:id", stockCtrl.updateStock);

// Delete stock
router.delete("/:id", stockCtrl.deleteStock);

module.exports = router;
