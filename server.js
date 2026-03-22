require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

// ================== DB ==================
mongoose.connect(process.env.MONGO_URI)
.then(() => console.log("DB Connected"))
.catch(err => console.log(err));

// ================== MODELS ==================
const User = mongoose.model("User", {
    username: String,
    password: String,
    balance: { type: Number, default: 0 },
    profit: { type: Number, default: 0 },
    isAdmin: { type: Boolean, default: false }
});

const Deposit = mongoose.model("Deposit", {
    userId: String,
    amount: Number,
    proof: String,
    status: String,
    createdAt: Date
});

const Withdrawal = mongoose.model("Withdrawal", {
    userId: String,
    amount: Number,
    wallet: String,
    status: String,
    createdAt: Date
});

// ================== AUTH ==================
function auth(req, res, next) {
    const token = req.headers.authorization?.split(" ")[1];
    if (!token) return res.sendStatus(401);

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();
    } catch {
        res.sendStatus(403);
    }
}

// ================== REGISTER ==================
app.post("/api/register", async (req, res) => {
    const { username, password } = req.body;

    const user = new User({ username, password });
    await user.save();

    res.json({ message: "تم التسجيل" });
});

// ================== LOGIN ==================
app.post("/api/login", async (req, res) => {
    const { username, password } = req.body;

    const user = await User.findOne({ username, password });
    if (!user) return res.json({ error: "خطأ" });

    const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET);

    res.json({ token });
});

// ================== USER ==================
app.get("/api/user", auth, async (req, res) => {
    const user = await User.findById(req.user.id);
    res.json(user);
});

// ================== DEPOSIT ==================
app.post("/api/deposit", auth, async (req, res) => {
    const { amount, proof } = req.body;

    await Deposit.create({
        userId: req.user.id,
        amount,
        proof,
        status: "pending",
        createdAt: new Date()
    });

    res.json({ message: "تم إرسال طلب الإيداع" });
});

// ================== WITHDRAW ==================
app.post("/api/withdraw", auth, async (req, res) => {
    const { amount, wallet } = req.body;

    const user = await User.findById(req.user.id);

    if (user.balance < amount) {
        return res.json({ error: "رصيد غير كافي" });
    }

    user.balance -= amount;
    await user.save();

    await Withdrawal.create({
        userId: req.user.id,
        amount,
        wallet,
        status: "pending",
        createdAt: new Date()
    });

    res.json({ message: "تم إرسال طلب السحب" });
});

// ================== ADMIN ==================
app.get("/api/admin/deposits", async (req, res) => {
    const data = await Deposit.find();
    res.json(data);
});

app.post("/api/admin/approve-deposit", async (req, res) => {
    const { id } = req.body;

    const d = await Deposit.findById(id);

    const user = await User.findById(d.userId);
    user.balance += d.amount;

    d.status = "approved";

    await user.save();
    await d.save();

    res.json({ message: "تم قبول الإيداع" });
});

app.get("/api/admin/withdrawals", async (req, res) => {
    const data = await Withdrawal.find();
    res.json(data);
});

app.post("/api/admin/approve-withdraw", async (req, res) => {
    const { id } = req.body;

    const w = await Withdrawal.findById(id);
    w.status = "approved";

    await w.save();

    res.json({ message: "تم قبول السحب" });
});

// ==================
app.listen(5000, () => console.log("Server running on 5000"));