const app = require('./app');
const PORT = process.env.PORT || 5000;

app.listen(PORT, process.env.HOST || "127.0.0.1", () => {
  console.log(`Server is running on port ${PORT}`);
});
