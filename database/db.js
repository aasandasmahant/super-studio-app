const fs = require('fs');
const path = require('path');
const DB_FILE = path.join(__dirname, 'store.json');
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, JSON.stringify({
    users: [],
    products: [
      { id: 1, title: 'Wireless Earbuds Pro', price: '₹1,499', tag: 'Trending' },
      { id: 2, title: 'Smart Watch Series', price: '₹2,299', tag: 'Recommended' }
    ],
    chats: [],
    ads: [],
    payments: []
  }, null, 2));
}
module.exports = {
  read: () => JSON.parse(fs.readFileSync(DB_FILE, 'utf8')),
  write: (data) => fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2))
};
