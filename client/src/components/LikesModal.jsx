import { useEffect } from 'react';
import { Heart, X } from 'lucide-react';
import Avatar from './Avatar';

const LikesModal = ({ open, likedUsernames = [], likesCount = 0, onClose }) => {
  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true">
      <div className="modal-card modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Heart size={18} fill="var(--like)" color="var(--like)" />
            Liked by ({likesCount})
          </h3>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="Close likes modal"
          >
            <X size={18} />
          </button>
        </div>
        <div className="modal-body">
          {likedUsernames.length === 0 ? (
            <p className="comments-empty">No likes yet. Be the first to like this post!</p>
          ) : (
            <div className="likes-list">
              {likedUsernames.map((username, index) => (
                <div key={`${username}-${index}`} className="likes-list-item">
                  <div className="likes-list-left">
                    <Avatar name={username} size={34} />
                    <span>{username}</span>
                  </div>
                  <Heart size={15} fill="var(--like)" color="var(--like)" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LikesModal;
