const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    username: {
      type: String,
      required: true,
      trim: true,
    },
    text: {
      type: String,
      required: [true, 'Comment text is required'],
      trim: true,
      maxlength: [1000, 'Comment cannot exceed 1000 characters'],
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true }
);

const postSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    text: {
      type: String,
      trim: true,
      maxlength: [2000, 'Post text cannot exceed 2000 characters'],
      default: '',
    },
    image: {
      type: String,
      default: '',
    },
    // Internal metadata used only for deleting stored images cleanly
    imagePublicId: {
      type: String,
      default: '',
      select: false,
    },
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    // Parallel list of usernames kept in sync with `likes` so liker names are saved directly in the post document
    likedUsernames: [
      {
        type: String,
        trim: true,
      },
    ],
    comments: [commentSchema],
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    collection: 'posts',
  }
);

// Compound index for fast profile feeds and reverse-chronological pagination
postSchema.index({ user: 1, createdAt: -1 });
postSchema.index({ createdAt: -1 });

// Require at least one of text or image before saving
postSchema.pre('validate', function (next) {
  const hasText = Boolean(this.text && this.text.trim().length > 0);
  const hasImage = Boolean(this.image && this.image.trim().length > 0);
  if (!hasText && !hasImage) {
    this.invalidate('text', 'A post must include either text or an image.');
  }
  next();
});

module.exports = mongoose.model('Post', postSchema);
