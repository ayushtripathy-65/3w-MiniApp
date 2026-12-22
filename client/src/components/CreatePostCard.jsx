import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Send, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import Avatar from './Avatar';

const MAX_TEXT_LENGTH = 2000;
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
const ALLOWED_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif'];

const CreatePostCard = ({ onPostCreated }) => {
  const { user, refreshUser } = useAuth();
  const [text, setText] = useState('');
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef(null);

  // Clean up object URLs to avoid memory leaks
  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_TYPES.includes(file.type)) {
      setError('Please select a JPG, PNG, WEBP, or GIF image.');
      e.target.value = '';
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setError('Image must be 5 MB or smaller.');
      e.target.value = '';
      return;
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setError('');
    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleRemoveImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(null);
    setPreviewUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();

    if (!trimmed && !imageFile) {
      setError('Write something or upload an image before posting.');
      return;
    }

    if (trimmed.length > MAX_TEXT_LENGTH) {
      setError(`Post text cannot exceed ${MAX_TEXT_LENGTH} characters.`);
      return;
    }

    setError('');
    setSubmitting(true);

    try {
      const formData = new FormData();
      if (trimmed) formData.append('text', trimmed);
      if (imageFile) formData.append('image', imageFile);

      const { data } = await api.post('/posts', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success(data.message || 'Post published!');
      setText('');
      handleRemoveImage();
      onPostCreated?.(data.post);
      refreshUser?.();
    } catch (err) {
      const msg = getErrorMessage(err, 'Failed to publish post.');
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  const remaining = MAX_TEXT_LENGTH - text.length;
  const counterClass =
    remaining < 0 ? 'limit' : remaining <= 120 ? 'warning' : '';

  return (
    <form className="card composer-card" onSubmit={handleSubmit} noValidate>
      <div className="composer-top">
        <Avatar name={user?.name} seed={user?._id} size={42} />
        <div className="composer-body">
          <textarea
            className="composer-textarea"
            placeholder={`What's on your mind, ${user?.name?.split(' ')[0] || 'friend'}?`}
            value={text}
            maxLength={MAX_TEXT_LENGTH + 50}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError('');
            }}
            disabled={submitting}
            aria-label="Create a post"
          />

          {previewUrl && (
            <div className="composer-preview-wrap">
              <img
                src={previewUrl}
                alt="Selected upload preview"
                className="composer-preview-img"
              />
              <button
                type="button"
                className="composer-preview-remove"
                onClick={handleRemoveImage}
                disabled={submitting}
                aria-label="Remove selected image"
              >
                <X size={16} />
              </button>
            </div>
          )}

          {error && <div className="composer-error">{error}</div>}
        </div>
      </div>

      <div className="composer-divider" />

      <div className="composer-footer">
        <div className="composer-tools">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={handleFileChange}
            hidden
          />
          <button
            type="button"
            className="composer-tool-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={submitting}
          >
            <ImagePlus size={17} />
            {imageFile ? 'Change photo' : 'Add photo'}
          </button>
        </div>

        <div className="composer-right">
          {text.length > 0 && (
            <span className={`char-counter ${counterClass}`}>
              {text.length}/{MAX_TEXT_LENGTH}
            </span>
          )}
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={submitting || (!text.trim() && !imageFile) || remaining < 0}
          >
            {submitting ? (
              <>
                <span className="spinner" />
                Posting...
              </>
            ) : (
              <>
                <Send size={15} />
                Post
              </>
            )}
          </button>
        </div>
      </div>
    </form>
  );
};

export default CreatePostCard;
