const VaccineStock = require("../models/VaccineStockModel");

/* GET ALL VACCINE STOCK */
exports.getAllStock = async (req, res) => {
  try {
    const stock = await VaccineStock.find({ isDeleted: false }).sort({ updatedAt: -1 });
    res.json(stock);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

/* ADD NEW VACCINE STOCK */
exports.addStock = async (req, res) => {
  try {
    const { vaccineName, totalStock, expiryDate } = req.body;
    
    // Check if vaccine already exists
    const exists = await VaccineStock.findOne({ vaccineName, isDeleted: false });
    if (exists) {
      return res.status(400).json({ message: "Vaccine already exists. Use update instead." });
    }

    const newStock = new VaccineStock({
      vaccineName,
      totalStock: totalStock || 0,
      usedStock: 0,
      remainingStock: totalStock || 0,
      expiryDate: expiryDate || null
    });

    await newStock.save();
    res.status(201).json(newStock);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

/* UPDATE VACCINE STOCK */
exports.updateStock = async (req, res) => {
  try {
    const { id } = req.params;
    const { totalStock, usedStock, expiryDate } = req.body;

    const stock = await VaccineStock.findOne({ _id: id, isDeleted: false });
    if (!stock) {
      return res.status(404).json({ message: "Vaccine stock not found" });
    }

    if (totalStock !== undefined) stock.totalStock = totalStock;
    if (usedStock !== undefined) stock.usedStock = usedStock;
    if (expiryDate !== undefined) stock.expiryDate = expiryDate;
    
    stock.remainingStock = stock.totalStock - stock.usedStock;
    stock.lastUpdated = new Date();

    await stock.save();
    res.json(stock);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

/* DELETE VACCINE STOCK (Soft Delete) */
exports.deleteStock = async (req, res) => {
  try {
    const { id } = req.params;

    const stock = await VaccineStock.findOneAndUpdate(
      { _id: id, isDeleted: false },
      { isDeleted: true },
      { new: true }
    );

    if (!stock) {
      return res.status(404).json({ message: "Vaccine stock not found" });
    }

    res.json({ message: "Vaccine stock deleted successfully" });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

/* GET SINGLE VACCINE STOCK */
exports.getStockById = async (req, res) => {
  try {
    const stock = await VaccineStock.findOne({ _id: req.params.id, isDeleted: false });
    if (!stock) {
      return res.status(404).json({ message: "Vaccine stock not found" });
    }
    res.json(stock);
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};

/* SEED INITIAL STOCK DATA */
exports.seedStock = async (req, res) => {
  try {
    // Calculate expiry dates (some vaccines expire in 1 year, some in 6 months)
    const getExpiryDate = (months) => {
      const date = new Date();
      date.setMonth(date.getMonth() + months);
      return date;
    };

    const defaultVaccines = [
      { vaccineName: 'Hepatitis B', totalStock: 150, usedStock: 20, remainingStock: 130, expiryDate: getExpiryDate(12) },
      { vaccineName: 'DTaP', totalStock: 80, usedStock: 35, remainingStock: 45, expiryDate: getExpiryDate(12) },
      { vaccineName: 'IPV', totalStock: 120, usedStock: 15, remainingStock: 105, expiryDate: getExpiryDate(12) },
      { vaccineName: 'Hib', totalStock: 60, usedStock: 30, remainingStock: 30, expiryDate: getExpiryDate(12) },
      { vaccineName: 'MMR', totalStock: 70, usedStock: 10, remainingStock: 60, expiryDate: getExpiryDate(18) },
      { vaccineName: 'Varicella', totalStock: 50, usedStock: 25, remainingStock: 25, expiryDate: getExpiryDate(18) },
      { vaccineName: 'Rotavirus', totalStock: 80, usedStock: 5, remainingStock: 75, expiryDate: getExpiryDate(6) },
      { vaccineName: 'PCV13', totalStock: 60, usedStock: 45, remainingStock: 15, expiryDate: getExpiryDate(12) },
      { vaccineName: 'Hepatitis A', totalStock: 90, usedStock: 10, remainingStock: 80, expiryDate: getExpiryDate(24) },
      { vaccineName: 'Influenza', totalStock: 100, usedStock: 50, remainingStock: 50, expiryDate: getExpiryDate(6) },
    ];

    for (const vaccine of defaultVaccines) {
      const exists = await VaccineStock.findOne({ vaccineName: vaccine.vaccineName, isDeleted: false });
      if (!exists) {
        await VaccineStock.create(vaccine);
      }
    }

    res.json({ message: "Stock data seeded successfully" });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
};
