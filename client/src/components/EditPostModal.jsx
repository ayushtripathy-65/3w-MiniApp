import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../api/axios';
import { resolveImageUrl } from '../utils/formatTime';

const MAX_TEXT_LENGTH = 2000;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

const EditPostModal = ({ open, post, onClose, onUpdated }) => {
  const [text, setText] = useState(post?.text || '');
  const [existingImage, setExistingImage] = useState(post?.image || '');
  const [removeImage, setRemoveImage] = useState(false);
  const [newFile, setNewFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    if (open && post) {
      setText(post.text || '');
      setExistingImage(post.image || '');
      setRemoveImage(false);
      setNewFile(null);
      setPreviewUrl('');
      setError('');
    }
  }, [open, post]);

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  useEffect(() => {
    if (!open) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape' && !saving) onClose?.();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, saving, onClose]);

  if (!open || !post) return null;

  const displayedImage = previewUrl || (!removeImage && existingImage ? resolveImageUrl(existingImage) : '');

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Only JPG, PNG, WEBP, or GIF images are allowed.');
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setError('Image must be 5 MB or smaller.');
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setError('');
    setNewFile(file);
    setRemoveImage(false);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleClearImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl('');
    setNewFile(null);
    setRemoveImage(true);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    const willHaveImage = Boolean(newFile || (existingImage && !removeImage));

    if (!trimmed && !willHaveImage) {
      setError('A post must contain either text or an image.');
      return;
    }
    if (trimmed.length > MAX_TEXT_LENGTH) {
      setError(`Text cannot exceed ${MAX_TEXT_LENGTH} characters.`);
      return;
    }

    setError('');
    setSaving(true);

    try {
      const formData = new FormData();
      formData.append('text', trimmed);
      if (newFile) {
        formData.append('image', newFile);
      } else if (removeImage) {
        formData.append('removeImage', 'true');
      }

      const { data } = await api.put(`/posts/${post._id}`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success(data.message || 'Post updated!');
      onUpdated?.(data.post);
      onClose?.();
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to update post.');
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="modal-backdrop" onClick={() => !saving && onClose?.()} role="dialog" aria-modal="true">
      <form className="modal-card" onClick={(e) => e.stopPropagation()} onSubmit={handleSave}>
        <div className="modal-header">
          <h3 className="modal-title">Edit Post</h3>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            disabled={saving}
            aria-label="Close edit modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <textarea
            className="form-input"
            rows={4}
            placeholder="Write something..."
            value={text}
            maxLength={MAX_TEXT_LENGTH}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError('');
            }}
            disabled={saving}
            style={{ resize: 'vertical' }}
          />

          {displayedImage && (
            <div className="composer-preview-wrap" style={{ marginTop: 0 }}>
              <img src={displayedImage} alt="Post attachment" className="composer-preview-img" />
              <button
                type="button"
                className="composer-preview-remove"
                onClick={handleClearImage}
                disabled={saving}
                aria-label="Remove image"
                title="Remove image"
              >
                <Trash2 size={15} />
              </button>
            </div>
          )}

          <div>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={handleFileChange}
              hidden
            />
            <button
              type="button"
              className="composer-tool-btn"
              onClick={() => fileRef.current?.click()}
              disabled={saving}
            >
              <ImagePlus size={16} />
              {displayedImage ? 'Replace photo' : 'Add photo'}
            </button>
          </div>

          {error && <div className="form-error">{error}</div>}
        </div>

        <div className="modal-footer">
          <button type="button" className="btn btn-secondary btn-sm" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
            {saving ? <span className="spinner" /> : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default EditPostModal;
