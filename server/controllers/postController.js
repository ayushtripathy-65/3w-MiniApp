const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Post = require('../models/Post');
const {
  isCloudinaryConfigured,
  uploadBufferToCloudinary,
  deleteFromCloudinary,
} = require('../config/cloudinary');
const { UPLOADS_DIR } = require('../middleware/upload');

/**
 * Safely delete a locally stored uploaded image file if it exists.
 */
const deleteLocalFile = (imageUrl) => {
  if (!imageUrl || !imageUrl.startsWith('/uploads/')) return;
  const filename = path.basename(imageUrl);
  const filePath = path.join(UPLOADS_DIR, filename);
  if (fs.existsSync(filePath)) {
    fs.unlink(filePath, (err) => {
      if (err) console.error('Failed to delete local upload:', err.message);
    });
  }
};

/**
 * Clean up an old image asset from either Cloudinary or local disk.
 */
const cleanupImage = async (imageUrl, imagePublicId) => {
  if (imagePublicId) {
    await deleteFromCloudinary(imagePublicId);
  } else if (imageUrl && imageUrl.startsWith('/uploads/')) {
    deleteLocalFile(imageUrl);
  }
};

/**
 * Upload an attached Multer file to Cloudinary or return the local /uploads URL.
 */
const handleImageUpload = async (file) => {
  if (!file) return { image: '', imagePublicId: '' };

  if (isCloudinaryConfigured()) {
    const result = await uploadBufferToCloudinary(file.buffer, 'mini-social-posts');
    return {
      image: result.secure_url,
      imagePublicId: result.public_id,
    };
  }

  return {
    image: `/uploads/${file.filename}`,
    imagePublicId: '',
  };
};

/**
 * Escape special regex characters for safe search queries.
 */
const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Format a post document consistently for API responses.
 */
const formatPost = (post, currentUserId = null) => {
  const obj = typeof post.toObject === 'function' ? post.toObject() : { ...post };
  delete obj.imagePublicId;

  const likes = (obj.likes || []).map((id) => id.toString());
  const isLiked = currentUserId ? likes.includes(currentUserId.toString()) : false;

  // Ensure comments are returned oldest-to-newest for natural reading order
  const comments = Array.isArray(obj.comments) ? obj.comments : [];

  return {
    ...obj,
    likes,
    likedUsernames: Array.isArray(obj.likedUsernames) ? obj.likedUsernames : [],
    likesCount: likes.length,
    isLiked,
    comments,
    commentsCount: comments.length,
  };
};

/**
 * @desc    Get public feed (paginated, reverse chronological)
 * @route   GET /api/posts?page=1&limit=10&userId=&search=
 * @access  Public
 */
const getPosts = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.userId) {
      if (!mongoose.Types.ObjectId.isValid(req.query.userId)) {
        return res.status(400).json({ success: false, message: 'Invalid user ID filter.' });
      }
      filter.user = req.query.userId;
    }

    if (req.query.search && req.query.search.trim()) {
      const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
      filter.text = regex;
    }

    const [posts, total] = await Promise.all([
      Post.find(filter)
        .populate('user', 'name createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Post.countDocuments(filter),
    ]);

    const currentUserId = req.user ? req.user._id : null;
    const totalPages = Math.ceil(total / limit) || 1;

    res.json({
      success: true,
      posts: posts.map((post) => formatPost(post, currentUserId)),
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasMore: page < totalPages,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Get a single post by ID
 * @route   GET /api/posts/:id
 * @access  Public
 */
const getPostById = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid post ID.' });
    }

    const post = await Post.findById(id).populate('user', 'name createdAt').lean();
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    res.json({
      success: true,
      post: formatPost(post, req.user ? req.user._id : null),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Create a new post (text, image, or both)
 * @route   POST /api/posts
 * @access  Private
 */
const createPost = async (req, res, next) => {
  try {
    const text = (req.body.text || '').trim();
    const file = req.file || null;

    if (!text && !file) {
      return res.status(400).json({
        success: false,
        message: 'Please write something or attach an image to create a post.',
      });
    }

    const { image, imagePublicId } = await handleImageUpload(file);

    const post = await Post.create({
      user: req.user._id,
      text,
      image,
      imagePublicId,
      likes: [],
      likedUsernames: [],
      comments: [],
    });

    await post.populate('user', 'name createdAt');

    res.status(201).json({
      success: true,
      message: 'Post published!',
      post: formatPost(post, req.user._id),
    });
  } catch (error) {
    // Clean up local disk file if DB write fails
    if (req.file && req.file.filename) {
      deleteLocalFile(`/uploads/${req.file.filename}`);
    }
    next(error);
  }
};

/**
 * @desc    Edit an existing post owned by the current user
 * @route   PUT /api/posts/:id
 * @access  Private (owner only)
 */
const updatePost = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid post ID.' });
    }

    const post = await Post.findById(id).select('+imagePublicId');
    if (!post) {
      if (req.file && req.file.filename) deleteLocalFile(`/uploads/${req.file.filename}`);
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    if (post.user.toString() !== req.user._id.toString()) {
      if (req.file && req.file.filename) deleteLocalFile(`/uploads/${req.file.filename}`);
      return res.status(403).json({
        success: false,
        message: 'You can only edit your own posts.',
      });
    }

    const newText = req.body.text !== undefined ? req.body.text.trim() : post.text;
    const removeImage = req.body.removeImage === 'true' || req.body.removeImage === true;

    const oldImage = post.image;
    const oldImagePublicId = post.imagePublicId;
    let shouldCleanupOldImage = false;

    if (req.file) {
      const uploaded = await handleImageUpload(req.file);
      post.image = uploaded.image;
      post.imagePublicId = uploaded.imagePublicId;
      shouldCleanupOldImage = Boolean(oldImage);
    } else if (removeImage) {
      post.image = '';
      post.imagePublicId = '';
      shouldCleanupOldImage = Boolean(oldImage);
    }

    post.text = newText;

    if (!post.text && !post.image) {
      if (req.file && req.file.filename) deleteLocalFile(`/uploads/${req.file.filename}`);
      return res.status(400).json({
        success: false,
        message: 'A post must have either text or an image.',
      });
    }

    await post.save();
    await post.populate('user', 'name createdAt');

    if (shouldCleanupOldImage) {
      await cleanupImage(oldImage, oldImagePublicId);
    }

    res.json({
      success: true,
      message: 'Post updated!',
      post: formatPost(post, req.user._id),
    });
  } catch (error) {
    if (req.file && req.file.filename) deleteLocalFile(`/uploads/${req.file.filename}`);
    next(error);
  }
};

/**
 * @desc    Delete a post owned by the current user
 * @route   DELETE /api/posts/:id
 * @access  Private (owner only)
 */
const deletePost = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid post ID.' });
    }

    const post = await Post.findById(id).select('+imagePublicId');
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    if (post.user.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own posts.',
      });
    }

    const { image, imagePublicId } = post;
    await post.deleteOne();
    await cleanupImage(image, imagePublicId);

    res.json({
      success: true,
      message: 'Post deleted successfully.',
      deletedId: id,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Toggle like / unlike on a post
 * @route   PATCH /api/posts/:id/like
 * @access  Private
 */
const toggleLike = async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid post ID.' });
    }

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    const userIdStr = req.user._id.toString();
    const existingIndex = post.likes.findIndex((uid) => uid.toString() === userIdStr);
    let isLiked;

    if (existingIndex >= 0) {
      post.likes.splice(existingIndex, 1);
      // Remove the matching username entry cleanly
      if (post.likedUsernames && post.likedUsernames.length > existingIndex) {
        post.likedUsernames.splice(existingIndex, 1);
      } else {
        const nameIdx = (post.likedUsernames || []).indexOf(req.user.name);
        if (nameIdx >= 0) post.likedUsernames.splice(nameIdx, 1);
      }
      isLiked = false;
    } else {
      post.likes.push(req.user._id);
      if (!Array.isArray(post.likedUsernames)) post.likedUsernames = [];
      post.likedUsernames.push(req.user.name);
      isLiked = true;
    }

    await post.save();

    res.json({
      success: true,
      postId: post._id,
      likes: post.likes.map((uid) => uid.toString()),
      likedUsernames: post.likedUsernames,
      likesCount: post.likes.length,
      isLiked,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Add a comment to a post
 * @route   POST /api/posts/:id/comments
 * @access  Private
 */
const addComment = async (req, res, next) => {
  try {
    const { id } = req.params;
    const text = (req.body.text || '').trim();

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ success: false, message: 'Invalid post ID.' });
    }

    if (!text) {
      return res.status(400).json({
        success: false,
        message: 'Comment text cannot be empty.',
      });
    }

    if (text.length > 1000) {
      return res.status(400).json({
        success: false,
        message: 'Comment cannot exceed 1000 characters.',
      });
    }

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    const newComment = {
      user: req.user._id,
      username: req.user.name,
      text,
      createdAt: new Date(),
    };

    post.comments.push(newComment);
    await post.save();

    const added = post.comments[post.comments.length - 1];

    res.status(201).json({
      success: true,
      message: 'Comment added!',
      postId: post._id,
      comment: added,
      comments: post.comments,
      commentsCount: post.comments.length,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * @desc    Delete a comment (comment author or post owner)
 * @route   DELETE /api/posts/:id/comments/:commentId
 * @access  Private
 */
const deleteComment = async (req, res, next) => {
  try {
    const { id, commentId } = req.params;
    if (
      !mongoose.Types.ObjectId.isValid(id) ||
      !mongoose.Types.ObjectId.isValid(commentId)
    ) {
      return res.status(400).json({ success: false, message: 'Invalid ID.' });
    }

    const post = await Post.findById(id);
    if (!post) {
      return res.status(404).json({ success: false, message: 'Post not found.' });
    }

    const comment = post.comments.id(commentId);
    if (!comment) {
      return res.status(404).json({ success: false, message: 'Comment not found.' });
    }

    const currentUserId = req.user._id.toString();
    const isCommentOwner = comment.user.toString() === currentUserId;
    const isPostOwner = post.user.toString() === currentUserId;

    if (!isCommentOwner && !isPostOwner) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this comment.',
      });
    }

    comment.deleteOne();
    await post.save();

    res.json({
      success: true,
      message: 'Comment deleted.',
      postId: post._id,
      comments: post.comments,
      commentsCount: post.comments.length,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPosts,
  getPostById,
  createPost,
  updatePost,
  deletePost,
  toggleLike,
  addComment,
  deleteComment,
};
