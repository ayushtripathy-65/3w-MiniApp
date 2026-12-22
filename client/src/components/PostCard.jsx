import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Heart,
  MessageCircle,
  MoreHorizontal,
  Pencil,
  Send,
  Trash2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import {
  formatFullDate,
  formatRelativeTime,
  resolveImageUrl,
} from '../utils/formatTime';
import Avatar from './Avatar';
import CommentsModal from './CommentsModal';
import ConfirmModal from './ConfirmModal';
import EditPostModal from './EditPostModal';
import ImageLightbox from './ImageLightbox';
import LikesModal from './LikesModal';

const INLINE_COMMENT_PREVIEW = 3;

const PostCard = ({ post, onPostUpdated, onPostDeleted }) => {
  const { user, isAuthenticated, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [likesOpen, setLikesOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [commentsExpanded, setCommentsExpanded] = useState(false);
  const [lightboxSrc, setLightboxSrc] = useState('');

  const [likeBusy, setLikeBusy] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);

  const menuRef = useRef(null);

  const authorId = post.user?._id || post.user;
  const authorName = post.user?.name || 'Community Member';
  const isOwner = Boolean(isAuthenticated && user?._id === authorId);

  const likes = post.likes || [];
  const likedUsernames = post.likedUsernames || [];
  const likesCount = post.likesCount ?? likes.length;
  const isLiked = Boolean(
    isAuthenticated && (post.isLiked || likes.includes(user?._id))
  );
  const comments = post.comments || [];
  const commentsCount = post.commentsCount ?? comments.length;
  const imageUrl = resolveImageUrl(post.image);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [menuOpen]);

  const requireLogin = (actionName) => {
    toast.error(`Please log in to ${actionName}.`);
    navigate('/login');
  };

  const handleToggleLike = async () => {
    if (!isAuthenticated) {
      requireLogin('like posts');
      return;
    }
    if (likeBusy) return;

    // Optimistic UI update for instant feedback
    const prevPost = post;
    const nextIsLiked = !isLiked;
    const nextLikes = nextIsLiked
      ? [...likes, user._id]
      : likes.filter((id) => id !== user._id);
    const nextLikedUsernames = nextIsLiked
      ? [...likedUsernames, user.name]
      : (() => {
          const idx = likedUsernames.indexOf(user.name);
          if (idx === -1) return likedUsernames;
          const copy = [...likedUsernames];
          copy.splice(idx, 1);
          return copy;
        })();

    onPostUpdated?.({
      ...post,
      likes: nextLikes,
      likedUsernames: nextLikedUsernames,
      likesCount: nextLikes.length,
      isLiked: nextIsLiked,
    });

    setLikeBusy(true);
    try {
      const { data } = await api.patch(`/posts/${post._id}/like`);
      onPostUpdated?.({
        ...post,
        likes: data.likes,
        likedUsernames: data.likedUsernames,
        likesCount: data.likesCount,
        isLiked: data.isLiked,
      });
    } catch (error) {
      // Revert on failure
      onPostUpdated?.(prevPost);
      toast.error(getErrorMessage(error, 'Could not update like.'));
    } finally {
      setLikeBusy(false);
    }
  };

  const submitComment = async (rawText) => {
    if (!isAuthenticated) {
      requireLogin('comment on posts');
      return false;
    }
    const trimmed = rawText.trim();
    if (!trimmed) return false;

    setCommentBusy(true);
    try {
      const { data } = await api.post(`/posts/${post._id}/comments`, {
        text: trimmed,
      });
      onPostUpdated?.({
        ...post,
        comments: data.comments,
        commentsCount: data.commentsCount,
      });
      toast.success('Comment posted!');
      return true;
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to add comment.'));
      return false;
    } finally {
      setCommentBusy(false);
    }
  };

  const handleInlineCommentSubmit = async (e) => {
    e.preventDefault();
    const ok = await submitComment(commentText);
    if (ok) {
      setCommentText('');
      setCommentsExpanded(true);
    }
  };

  const handleDeleteComment = async (commentId) => {
    try {
      const { data } = await api.delete(
        `/posts/${post._id}/comments/${commentId}`
      );
      onPostUpdated?.({
        ...post,
        comments: data.comments,
        commentsCount: data.commentsCount,
      });
      toast.success('Comment deleted.');
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete comment.'));
    }
  };

  const handleDeletePost = async () => {
    setDeleting(true);
    try {
      await api.delete(`/posts/${post._id}`);
      toast.success('Post deleted.');
      setDeleteOpen(false);
      onPostDeleted?.(post._id);
      refreshUser?.();
    } catch (error) {
      toast.error(getErrorMessage(error, 'Failed to delete post.'));
    } finally {
      setDeleting(false);
    }
  };

  const visibleComments = comments.slice(-INLINE_COMMENT_PREVIEW);

  const renderLikedSummary = () => {
    if (likesCount === 0 || likedUsernames.length === 0) return null;
    if (likedUsernames.length === 1) {
      return (
        <div className="liked-by-summary">
          Liked by <strong>{likedUsernames[0]}</strong>
        </div>
      );
    }
    if (likedUsernames.length === 2) {
      return (
        <div className="liked-by-summary">
          Liked by <strong>{likedUsernames[0]}</strong> and{' '}
          <strong>{likedUsernames[1]}</strong>
        </div>
      );
    }
    return (
      <div className="liked-by-summary">
        Liked by <strong>{likedUsernames[0]}</strong>,{' '}
        <strong>{likedUsernames[1]}</strong> and{' '}
        <button
          type="button"
          className="post-stat-btn"
          style={{ display: 'inline', fontWeight: 600, color: 'var(--text-secondary)' }}
          onClick={() => setLikesOpen(true)}
        >
          {likedUsernames.length - 2} other{likedUsernames.length - 2 === 1 ? '' : 's'}
        </button>
      </div>
    );
  };

  return (
    <article className="card post-card">
      <div className="post-header">
        <div className="post-author">
          <Link to={`/profile/${authorId}`}>
            <Avatar name={authorName} seed={authorId} size={42} />
          </Link>
          <div className="post-author-info">
            <Link to={`/profile/${authorId}`} className="post-author-name">
              {authorName}
            </Link>
            <span
              className="post-timestamp"
              title={formatFullDate(post.createdAt)}
            >
              {formatRelativeTime(post.createdAt)}
            </span>
          </div>
        </div>

        {isOwner && (
          <div className="post-menu-wrap" ref={menuRef}>
            <button
              type="button"
              className="btn-icon"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="Post options"
            >
              <MoreHorizontal size={20} />
            </button>
            {menuOpen && (
              <div className="post-menu-dropdown">
                <button
                  type="button"
                  className="post-menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    setEditOpen(true);
                  }}
                >
                  <Pencil size={15} />
                  Edit post
                </button>
                <button
                  type="button"
                  className="post-menu-item danger"
                  onClick={() => {
                    setMenuOpen(false);
                    setDeleteOpen(true);
                  }}
                >
                  <Trash2 size={15} />
                  Delete post
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {post.text && <p className="post-text">{post.text}</p>}

      {imageUrl && (
        <div
          className="post-image-wrap"
          onClick={() => setLightboxSrc(imageUrl)}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') setLightboxSrc(imageUrl);
          }}
          aria-label="View full size image"
        >
          <img
            src={imageUrl}
            alt={post.text ? `Post by ${authorName}` : `Photo shared by ${authorName}`}
            className="post-image"
            loading="lazy"
          />
        </div>
      )}

      {(likesCount > 0 || commentsCount > 0) && (
        <>
          <div className="post-stats-row">
            <div>
              {likesCount > 0 && (
                <button
                  type="button"
                  className="post-stat-btn"
                  onClick={() => setLikesOpen(true)}
                >
                  <span className="liked-mini-dot">
                    <Heart size={10} fill="#ffffff" color="#ffffff" />
                  </span>
                  {likesCount} {likesCount === 1 ? 'like' : 'likes'}
                </button>
              )}
            </div>
            <div>
              {commentsCount > 0 && (
                <button
                  type="button"
                  className="post-stat-btn"
                  onClick={() => setCommentsExpanded((prev) => !prev)}
                >
                  {commentsCount} {commentsCount === 1 ? 'comment' : 'comments'}
                </button>
              )}
            </div>
          </div>
          {renderLikedSummary()}
        </>
      )}

      <div className="post-actions-divider" />

      <div className="post-actions">
        <button
          type="button"
          className={`post-action-btn ${isLiked ? 'liked' : ''}`}
          onClick={handleToggleLike}
          disabled={likeBusy}
          aria-pressed={isLiked}
        >
          <Heart
            size={18}
            fill={isLiked ? 'var(--like)' : 'none'}
            color={isLiked ? 'var(--like)' : 'currentColor'}
          />
          {isLiked ? 'Liked' : 'Like'}
        </button>

        <button
          type="button"
          className={`post-action-btn ${commentsExpanded ? 'active' : ''}`}
          onClick={() => setCommentsExpanded((prev) => !prev)}
        >
          <MessageCircle size={18} />
          Comment
        </button>
      </div>

      {commentsExpanded && (
        <div className="comments-section">
          {commentsCount > 0 && (
            <div className="comments-header">
              <span>
                {commentsCount > INLINE_COMMENT_PREVIEW
                  ? `Showing latest ${INLINE_COMMENT_PREVIEW} of ${commentsCount} comments`
                  : `${commentsCount} ${commentsCount === 1 ? 'Comment' : 'Comments'}`}
              </span>
              {commentsCount > INLINE_COMMENT_PREVIEW && (
                <button
                  type="button"
                  className="comments-view-all-btn"
                  onClick={() => setCommentsOpen(true)}
                >
                  View all comments
                </button>
              )}
            </div>
          )}

          {visibleComments.length === 0 ? (
            <p className="comments-empty">No comments yet. Be the first to reply!</p>
          ) : (
            <div className="comments-list">
              {visibleComments.map((comment) => {
                const commentUserId = comment.user?._id || comment.user;
                const canDelete =
                  isAuthenticated &&
                  (commentUserId === user?._id || isOwner);
                return (
                  <div key={comment._id} className="comment-item">
                    <Link to={`/profile/${commentUserId}`}>
                      <Avatar name={comment.username} seed={commentUserId} size={32} />
                    </Link>
                    <div className="comment-bubble">
                      <div className="comment-meta">
                        <Link to={`/profile/${commentUserId}`} className="comment-author">
                          {comment.username}
                        </Link>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span
                            className="comment-time"
                            title={formatFullDate(comment.createdAt)}
                          >
                            {formatRelativeTime(comment.createdAt)}
                          </span>
                          {canDelete && (
                            <button
                              type="button"
                              className="comment-delete-btn"
                              onClick={() => handleDeleteComment(comment._id)}
                              title="Delete comment"
                              aria-label="Delete comment"
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="comment-text">{comment.text}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {isAuthenticated ? (
            <form className="comment-form" onSubmit={handleInlineCommentSubmit}>
              <Avatar name={user?.name} seed={user?._id} size={32} />
              <input
                type="text"
                className="comment-input"
                placeholder="Write a comment..."
                value={commentText}
                maxLength={1000}
                onChange={(e) => setCommentText(e.target.value)}
                disabled={commentBusy}
              />
              <button
                type="submit"
                className="comment-submit-btn"
                disabled={commentBusy || !commentText.trim()}
                aria-label="Post comment"
              >
                {commentBusy ? <span className="spinner" /> : <Send size={15} />}
              </button>
            </form>
          ) : (
            <p
              style={{
                margin: 0,
                textAlign: 'center',
                fontSize: '0.86rem',
                color: 'var(--text-muted)',
              }}
            >
              <Link to="/login" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                Log in
              </Link>{' '}
              to add a comment.
            </p>
          )}
        </div>
      )}

      {/* Modals */}
      <LikesModal
        open={likesOpen}
        likedUsernames={likedUsernames}
        likesCount={likesCount}
        onClose={() => setLikesOpen(false)}
      />

      <CommentsModal
        open={commentsOpen}
        post={post}
        comments={comments}
        currentUserId={user?._id}
        postOwnerId={authorId}
        isAuthenticated={isAuthenticated}
        onAddComment={submitComment}
        onDeleteComment={handleDeleteComment}
        onClose={() => setCommentsOpen(false)}
      />

      <EditPostModal
        open={editOpen}
        post={post}
        onClose={() => setEditOpen(false)}
        onUpdated={(updated) => onPostUpdated?.(updated)}
      />

      <ConfirmModal
        open={deleteOpen}
        title="Delete post?"
        message="This post and all its comments will be permanently removed."
        confirmLabel="Delete"
        danger
        loading={deleting}
        onConfirm={handleDeletePost}
        onCancel={() => !deleting && setDeleteOpen(false)}
      />

      <ImageLightbox
        src={lightboxSrc}
        alt={`Image shared by ${authorName}`}
        onClose={() => setLightboxSrc('')}
      />
    </article>
  );
};

export default PostCard;
