const express = require('express');
const QRCode = require('qrcode');
const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());

// أول خدمة: تحويل من JSON لـ CSV
app.use(express.json());
app.post('/json-to-csv', (req, res) => {
  try {
    const data = req.body?.data;
    if (!Array.isArray(data) || data.length === 0) {
      return res.status(400).json({ error: 'أرسل مصفوفة data تحتوي على كائنات' });
    }

    const headers = Object.keys(data[0]);
    const escape = (val) => {
      if (val === null || val === undefined) return '';
      const str = String(val);
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const rows = data.map(obj => headers.map(h => escape(obj[h])).join(','));
    const csv = [headers.join(','), ...rows].join('\n');

    res.json({ csv });
  } catch (err) {
    res.status(500).json({ error: 'حدث خطأ أثناء التحويل', details: err.message });
  }
});
// نقطة اختبار أساسية
app.get('/', (req, res) => {
  res.json({ message: 'Data Utility API is running!' });
});

// خدمة تحويل العملات
app.get('/convert-currency', async (req, res) => {
  const { from, to, amount } = req.query;
  if (!from || !to || !amount) {
    return res.status(400).json({ error: 'أرسل from و to و amount' });
  }
  try {
    const response = await fetch(`https://open.er-api.com/v6/latest/${from.toUpperCase()}`);
    const data = await response.json();
    if (!data.rates || !data.rates[to.toUpperCase()]) {
      return res.status(400).json({ error: 'عملة غير معروفة' });
    }
    const rate = data.rates[to.toUpperCase()];
    const result = (parseFloat(amount) * rate).toFixed(2);
    res.json({ from, to, amount, rate, result });
  } catch (err) {
    res.status(500).json({ error: 'فشل في جلب أسعار الصرف' });
  }
});

// خدمة تحويل التاريخ
app.get('/convert-date', (req, res) => {
  const { date, format } = req.query;
  if (!date) {
    return res.status(400).json({ error: 'أرسل date' });
  }
  const d = new Date(date);
  if (isNaN(d.getTime())) {
    return res.status(400).json({ error: 'تاريخ غير صالح' });
  }
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const results = {
    iso: d.toISOString(),
    'yyyy-mm-dd': `${yyyy}-${mm}-${dd}`,
    'dd/mm/yyyy': `${dd}/${mm}/${yyyy}`,
    'mm/dd/yyyy': `${mm}/${dd}/${yyyy}`,
    timestamp: d.getTime(),
    dayOfWeek: d.toLocaleDateString('en-US', { weekday: 'long' })
  };
  if (format && results[format]) {
    return res.json({ input: date, format, result: results[format] });
  }
  res.json({ input: date, formats: results });
});

// خدمة تحويل الوحدات
app.get('/convert-unit', (req, res) => {
  const { value, from, to } = req.query;
  if (!value || !from || !to) {
    return res.status(400).json({ error: 'أرسل value و from و to' });
  }
  const v = parseFloat(value);
  const conversions = {
    'km_mi': v => v * 0.621371,
    'mi_km': v => v / 0.621371,
    'kg_lb': v => v * 2.20462,
    'lb_kg': v => v / 2.20462,
    'c_f': v => (v * 9/5) + 32,
    'f_c': v => (v - 32) * 5/9,
    'l_gal': v => v * 0.264172,
    'gal_l': v => v / 0.264172,
    'm_ft': v => v * 3.28084,
    'ft_m': v => v / 3.28084,
    'cm_in': v => v * 0.393701,
    'in_cm': v => v / 0.393701
  };
  const key = `${from.toLowerCase()}_${to.toLowerCase()}`;
  if (!conversions[key]) {
    return res.status(400).json({ error: 'تحويل غير مدعوم', supported: Object.keys(conversions) });
  }
  const result = conversions[key](v).toFixed(4);
  res.json({ value: v, from, to, result: parseFloat(result) });
});

// خدمة توليد QR Code
app.get('/generate-qr', async (req, res) => {
  const { text } = req.query;
  if (!text) {
    return res.status(400).json({ error: 'أرسل text' });
  }
  try {
    const qrDataUrl = await QRCode.toDataURL(text);
    res.json({ text, qrCode: qrDataUrl });
  } catch (err) {
    res.status(500).json({ error: 'فشل في توليد QR code' });
  }
});
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

