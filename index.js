const express = require("express");
const fs = require("fs");
const path = require("path");
const connectDB = require("./config/db");
const Movie = require("./models/Product");
const upload = require("./middleware/upload");

const app = express();
const PORT = 5000;

connectDB();

app.set("view engine", "ejs");
app.use(express.urlencoded());
app.use(express.static("public"));

const genres = ["Action", "Comedy", "Drama", "Horror", "Romance", "Sci-Fi", "Thriller", "Animation", "Documentary"];

app.get("/", (req, res) => {
  res.render("home");
});

app.get("/movie/add", (req, res) => {
  res.render("form", {
    title: "Add Movie",
    movie: null,
    genres
  });
});

app.post("/movie/save", upload.single("image"), async (req, res) => {
  try {
    const { title, genre, releaseYear, rating, description } = req.body;
    const finalRating = Math.min(Math.max(Number(rating) || 0, 0), 10);

    await Movie.create({
      title,
      genre,
      releaseYear,
      rating: finalRating,
      description,
      image: req.file ? req.file.filename : ""
    });

    res.redirect("/movies");
  } catch (error) {
    console.log(error);
    res.send("Movie save failed!");
  }
});

app.get("/movies", async (req, res) => {
  try {
    const movies = await Movie.find().sort({ createdAt: -1 });
    res.render("inventory-all", { movies });
  } catch (error) {
    console.log(error);
    res.send("Movies data not found!");
  }
});

app.get("/movie/:id", async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.redirect("/movies");
    res.render("inventory", { movie });
  } catch (error) {
    console.log(error);
    res.redirect("/movies");
  }
});

app.get("/edit/:id", async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.redirect("/movies");
    res.render("form", { title: "Update Movie", movie, genres });
  } catch (error) {
    console.log(error);
    res.redirect("/movies");
  }
});

app.post("/update/:id", upload.single("image"), async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);
    if (!movie) return res.redirect("/movies");

    let imageName = movie.image;

    if (req.file) {
      if (movie.image) {
        const oldImagePath = path.join(__dirname, "public/uploads", movie.image);
        if (fs.existsSync(oldImagePath)) {
          fs.unlinkSync(oldImagePath);
        }
      }
      imageName = req.file.filename;
    }

    const finalRating = Math.min(Math.max(Number(req.body.rating) || 0, 0), 10);

    await Movie.findByIdAndUpdate(req.params.id, {
      title: req.body.title,
      genre: req.body.genre,
      releaseYear: req.body.releaseYear,
      rating: finalRating,
      description: req.body.description,
      image: imageName
    });

    res.redirect("/movies");
  } catch (error) {
    console.log(error);
    res.send("Movie update failed!");
  }
});

app.get("/delete/:id", async (req, res) => {
  try {
    const movie = await Movie.findById(req.params.id);

    if (movie && movie.image) {
      const imagePath = path.join(__dirname, "public/uploads", movie.image);
      if (fs.existsSync(imagePath)) {
        fs.unlinkSync(imagePath);
      }
    }

    await Movie.findByIdAndDelete(req.params.id);
    res.redirect("/movies");
  } catch (error) {
    console.log(error);
    res.redirect("/movies");
  }
});

app.get("/product/add", (req, res) => res.redirect("/movie/add"));
app.get("/inventory", (req, res) => res.redirect("/movies"));
app.get("/product/:id", (req, res) => res.redirect(`/movie/${req.params.id}`));

app.listen(PORT, () => {
  console.log(`Server Running On http://localhost:${PORT}`);
});
