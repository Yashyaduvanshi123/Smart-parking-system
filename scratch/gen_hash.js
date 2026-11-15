// Generate a stable bcrypt hash for "admin123" to use in schema.sql
const bcrypt = require('bcryptjs');

// Use a fixed salt so hash is deterministic and reproducible
const salt = bcrypt.genSaltSync(10);
const hash = bcrypt.hashSync('admin123', salt);

console.log('Hash:', hash);
console.log('Verify:', bcrypt.compareSync('admin123', hash));
