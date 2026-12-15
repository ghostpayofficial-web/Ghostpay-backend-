const express = require('express');
const cors = require('cors');
const fs = require('fs');
const app = express();
app.use(cors());
app.use(express.json());
let db = { users: [], payments: [], sends: [] };
if (fs.existsSync('db.json')) db = JSON.parse(fs.readFileSync('db.json'));
function save(){ fs.writeFileSync('db.json', JSON.stringify(db)); }
function findUser(phone){ return db.users.find(u => u.phone === phone); }
app.post('/register', (req, res) => {
  const { name, phone, pin } = req.body;
  if (findUser(phone)) return res.json({ success: false, message: "Phone already registered" });
  const user = { name, phone, pin, balance: 0, subUntil: null };
  db.users.push(user); save();
  res.json({ success: true, message: "Welcome " + name, user });
});
app.post('/login', (req, res) => {
  const { phone, pin } = req.body;
  const u = findUser(phone);
  if (!u || u.pin !== pin) return res.json({ success: false, message: "Wrong phone or PIN" });
  res.json({ success: true, user: u });
});
app.post('/send-otp', (req, res) => {
  res.json({ success: true, message: "OTP is 1234 for demo", otp: "1234" });
});
app.post('/submit-sub', (req, res) => {
  const { phone, mpesaCode } = req.body;
  db.payments.push({ phone, mpesaCode, amount: 20, type: "SUB", status: "PENDING", time: new Date().toISOString() });
  save(); res.json({ success: true, message: "Code received. Wait approval." });
});
app.post('/deposit', (req, res) => {
  const { phone, mpesaCode, amount } = req.body;
  db.payments.push({ phone, mpesaCode, amount: Number(amount), type: "DEPOSIT", status: "PENDING", time: new Date().toISOString() });
  save(); res.json({ success: true, message: "Deposit code received." });
});
app.get('/admin/pending', (req, res) => { res.json(db.payments.filter(p => p.status === "PENDING")); });
app.post('/admin/approve', (req, res) => {
  const { mpesaCode } = req.body;
  const p = db.payments.find(x => x.mpesaCode === mpesaCode);
  if (!p) return res.json({ success: false, message: "Not found" });
  p.status = "APPROVED";
  const u = findUser(p.phone);
  if (u) {
    if (p.type === "DEPOSIT") u.balance += Number(p.amount);
    if (p.type === "SUB") u.subUntil = new Date(Date.now() + 30*24*60*60*1000).toISOString();
  }
  save(); res.json({ success: true, message: "Approved " + mpesaCode });
});
app.post('/send', (req, res) => {
  const { fromPhone, toPhone, amount } = req.body;
  const from = findUser(fromPhone); const to = findUser(toPhone);
  if (!from || !to) return res.json({ success: false, message: "User not found" });
  if (!from.subUntil || new Date(from.subUntil) < new Date()) return res.json({ success: false, message: "No sub. Pay 20 Bob" });
  if (from.balance < Number(amount)) return res.json({ success: false, message: "Low balance" });
  from.balance -= Number(amount); to.balance += Number(amount);
  db.sends.push({ from: fromPhone, to: toPhone, amount: Number(amount), time: new Date().toISOString() });
  save(); res.json({ success: true, message: "Sent " + amount + " FREE to " + to.name });
});
app.post('/withdraw', (req, res) => {
  const { phone, amount } = req.body;
  const u = findUser(phone);
  if (!u) return res.json({ success: false, message: "User not found" });
  if (u.balance < Number(amount)) return res.json({ success: false, message: "Low balance" });
  u.balance -= Number(amount); save();
  res.json({ success: true, message: "Withdraw " + amount + " received" });
});
app.get('/user/:phone', (req, res) => {
  const u = findUser(req.params.phone);
  if (!u) return res.json({ success: false });
  res.json({ success: true, user: u });
});
app.get('/', (req, res) => res.send("GHOSTPAY BACKEND LIVE"));
app.listen(process.env.PORT || 3000, () => console.log("Running"));
