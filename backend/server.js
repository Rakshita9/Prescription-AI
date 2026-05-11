require("dotenv").config();
const express = require("express");
const cors = require("cors");
const analyzeRoute = require("./routes/analyze");

const app = express();

app.use(
    cors({
        origin: true,
    })
);
app.use(express.json());
app.use("/api", analyzeRoute);

app.get("/", (req, res) => {
    res.send("Prescription AI Backend Running");
});

const port = process.env.PORT || 5000;

app.listen(port, () => {
    console.log(`Server running on port ${port}`);
});