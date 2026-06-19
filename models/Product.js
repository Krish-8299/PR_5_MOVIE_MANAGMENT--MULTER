const mongoose = require("mongoose");

const movieSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true
    },
    genre: {
      type: String,
      required: true,
      enum: ["Action", "Comedy", "Drama", "Horror", "Romance", "Sci-Fi", "Thriller", "Animation", "Documentary"]
    },
    releaseYear: {
      type: Number,
      required: true
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 10
    },
    image: String,
    description: String
  },
);

module.exports = mongoose.model("Movie", movieSchema);
