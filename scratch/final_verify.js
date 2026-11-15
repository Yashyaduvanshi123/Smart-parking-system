const bcrypt = require('bcryptjs');

// Exact hash from schema.sql line 64
const hash = '$2b$10$FvKLr8hWpnQQC3DEkNnsi.ACs62RcJzmU9MrySIOC6OPYYtKJqknq';

console.log('Hash:', hash);
console.log('Length:', hash.length);

bcrypt.compare('admin123', hash).then(result => {
  console.log('bcrypt.compare("admin123", hash):', result);
});
