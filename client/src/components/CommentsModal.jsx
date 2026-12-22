import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageCircle, Send, Trash2, X } from 'lucide-react';
import { formatFullDate, formatRelativeTime } from '../utils/formatTime';
import Avatar from './Avatar';

const CommentsModal = ({
  open,
  post,
  comments = [],
  currentUserId,
  postOwnerId,
  isAuthenticated,
  onAddComment,
  onDeleteComment,
  onClose,
}) => {
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open || !post) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    setSubmitting(true);
    const ok = await onAddComment(trimmed);
    setSubmitting(false);
    if (ok) setText('');
  };

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <MessageCircle size={18} color="var(--primary)" />
            Comments ({comments.length})
          </h3>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close comments modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {comments.length === 0 ? (
            <p className="comments-empty">No comments yet. Start the conversation!</p>
          ) : (
            <div className="comments-list" style={{ marginBottom: 0 }}>
              {comments.map((comment) => {
                const canDelete =
                  isAuthenticated &&
                  (comment.user === currentUserId ||
                    comment.user?._id === currentUserId ||
                    postOwnerId === currentUserId);
                return (
                  <div key={comment._id} className="comment-item">
                    <Avatar name={comment.username} seed={comment.user} size={32} />
                    <div className="comment-bubble">
                      <div className="comment-meta">
                        <Link
                          to={`/profile/${comment.user?._id || comment.user}`}
                          className="comment-author"
                          onClick={onClose}
                        >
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
                              onClick={() => onDeleteComment(comment._id)}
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
        </div>

        <div className="modal-footer" style={{ display: 'block' }}>
          {isAuthenticated ? (
            <form className="comment-form" onSubmit={handleSubmit}>
              <input
                type="text"
                className="comment-input"
                placeholder="Write a comment..."
                value={text}
                maxLength={1000}
                onChange={(e) => setText(e.target.value)}
                disabled={submitting}
              />
              <button
                type="submit"
                className="comment-submit-btn"
                disabled={submitting || !text.trim()}
                aria-label="Send comment"
              >
                {submitting ? <span className="spinner" /> : <Send size={15} />}
              </button>
            </form>
          ) : (
            <p style={{ margin: 0, textAlign: 'center', fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              <Link to="/login" onClick={onClose} style={{ color: 'var(--primary)', fontWeight: 600 }}>
                Log in
              </Link>{' '}
              to join the conversation.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default CommentsModal;
