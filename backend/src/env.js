// Nạp .env (Node >= 20.12)
try { process.loadEnvFile(require('path').join(__dirname, '..', '.env')); } catch { /* dùng giá trị mặc định */ }
