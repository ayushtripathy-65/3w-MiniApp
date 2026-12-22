import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AlertCircle, ArrowLeft, Calendar, Mail, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { formatFullDate } from '../utils/formatTime';
import Avatar from '../components/Avatar';
import CreatePostCard from '../components/CreatePostCard';
import PostCard from '../components/PostCard';
import PostSkeleton from '../components/PostSkeleton';

const PAGE_SIZE = 10;

const ProfilePage = () => {
  const { userId: paramUserId } = useParams();
  const { user: currentUser, isAuthenticated } = useAuth();

  const targetUserId = paramUserId || currentUser?._id;
  const isOwnProfile = Boolean(
    isAuthenticated && currentUser?._id && targetUserId === currentUser._id
  );

  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState({
    postsCount: 0,
    totalLikes: 0,
    totalComments: 0,
  });
  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, hasMore: false });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const loadProfileAndPosts = useCallback(async () => {
    if (!targetUserId) {
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const [profileRes, postsRes] = await Promise.all([
        api.get(`/auth/users/${targetUserId}`),
        api.get('/posts', {
          params: { userId: targetUserId, page: 1, limit: PAGE_SIZE },
        }),
      ]);

      setProfile(profileRes.data.user);
      setStats(
        profileRes.data.stats || {
          postsCount: 0,
          totalLikes: 0,
          totalComments: 0,
        }
      );
      setPosts(postsRes.data.posts || []);
      setPagination(postsRes.data.pagination || { total: 0, hasMore: false });
      setPage(1);
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load profile.'));
    } finally {
      setLoading(false);
    }
  }, [targetUserId]);

  useEffect(() => {
    loadProfileAndPosts();
  }, [loadProfileAndPosts]);

  const handleLoadMore = async () => {
    if (loadingMore || !pagination.hasMore) return;
    setLoadingMore(true);
    try {
      const nextPage = page + 1;
      const { data } = await api.get('/posts', {
        params: { userId: targetUserId, page: nextPage, limit: PAGE_SIZE },
      });
      setPosts((prev) => {
        const ids = new Set(prev.map((p) => p._id));
        return [...prev, ...(data.posts || []).filter((p) => !ids.has(p._id))];
      });
      setPagination(data.pagination || { total: 0, hasMore: false });
      setPage(nextPage);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Failed to load more posts.'));
    } finally {
      setLoadingMore(false);
    }
  };

  const handlePostCreated = (newPost) => {
    setPosts((prev) => [newPost, ...prev]);
    setStats((prev) => ({ ...prev, postsCount: prev.postsCount + 1 }));
    setPagination((prev) => ({ ...prev, total: prev.total + 1 }));
  };

  const handlePostUpdated = (updatedPost) => {
    setPosts((prev) => {
      const prevPost = prev.find((p) => p._id === updatedPost._id);
      if (prevPost) {
        const likesDelta = (updatedPost.likesCount ?? 0) - (prevPost.likesCount ?? 0);
        const commentsDelta =
          (updatedPost.commentsCount ?? 0) - (prevPost.commentsCount ?? 0);
        if (likesDelta !== 0 || commentsDelta !== 0) {
          setStats((s) => ({
            ...s,
            totalLikes: Math.max(0, s.totalLikes + likesDelta),
            totalComments: Math.max(0, s.totalComments + commentsDelta),
          }));
        }
      }
      return prev.map((p) => (p._id === updatedPost._id ? updatedPost : p));
    });
  };

  const handlePostDeleted = (deletedId) => {
    setPosts((prev) => {
      const removed = prev.find((p) => p._id === deletedId);
      if (removed) {
        setStats((s) => ({
          postsCount: Math.max(0, s.postsCount - 1),
          totalLikes: Math.max(0, s.totalLikes - (removed.likesCount ?? 0)),
          totalComments: Math.max(0, s.totalComments - (removed.commentsCount ?? 0)),
        }));
      }
      return prev.filter((p) => p._id !== deletedId);
    });
    setPagination((prev) => ({ ...prev, total: Math.max(0, prev.total - 1) }));
  };

  if (loading) {
    return (
      <div className="profile-container">
        <div className="card" style={{ height: 220, overflow: 'hidden' }}>
          <div className="skeleton" style={{ height: 112, borderRadius: 0 }} />
          <div style={{ padding: 20, display: 'flex', gap: 14, alignItems: 'center' }}>
            <div className="skeleton skeleton-circle" style={{ width: 64, height: 64 }} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div className="skeleton" style={{ width: '40%', height: 18 }} />
              <div className="skeleton" style={{ width: '28%', height: 13 }} />
            </div>
          </div>
        </div>
        <PostSkeleton />
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="profile-container">
        <div className="card state-card">
          <div className="state-icon error">
            <AlertCircle size={26} />
          </div>
          <h3>Profile unavailable</h3>
          <p>{error || 'We could not find this user.'}</p>
          <Link to="/" className="btn btn-primary btn-sm">
            <ArrowLeft size={15} />
            Back to Feed
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="profile-container">
      <div>
        <Link to="/" className="btn btn-ghost btn-sm" style={{ paddingLeft: 8 }}>
          <ArrowLeft size={16} />
          Back to Feed
        </Link>
      </div>

      <div className="card profile-hero">
        <div className="profile-cover" />
        <div className="profile-info-body">
          <div className="profile-avatar-row">
            <div className="profile-avatar-ring">
              <Avatar name={profile.name} seed={profile._id} size={76} />
            </div>
          </div>

          <h1 className="profile-name">{profile.name}</h1>

          <div className="profile-meta">
            {isOwnProfile && currentUser?.email && (
              <span className="profile-meta-item">
                <Mail size={14} />
                {currentUser.email}
              </span>
            )}
            <span className="profile-meta-item">
              <Calendar size={14} />
              Joined {formatFullDate(profile.createdAt, false)}
            </span>
          </div>

          <div className="profile-stats-grid">
            <div className="profile-stat-box">
              <div className="profile-stat-value">{stats.postsCount}</div>
              <div className="profile-stat-label">
                {stats.postsCount === 1 ? 'Post' : 'Posts'}
              </div>
            </div>
            <div className="profile-stat-box">
              <div className="profile-stat-value">{stats.totalLikes}</div>
              <div className="profile-stat-label">Likes Received</div>
            </div>
            <div className="profile-stat-box">
              <div className="profile-stat-value">{stats.totalComments}</div>
              <div className="profile-stat-label">Comments</div>
            </div>
          </div>
        </div>
      </div>

      {isOwnProfile && <CreatePostCard onPostCreated={handlePostCreated} />}

      <h2 className="profile-section-title">
        {isOwnProfile ? 'Your Posts' : `Posts by ${profile.name}`}
      </h2>

      {posts.length === 0 ? (
        <div className="card state-card">
          <div className="state-icon">
            <Sparkles size={26} />
          </div>
          <h3>No posts yet</h3>
          <p>
            {isOwnProfile
              ? 'Share your first update or photo using the box above!'
              : `${profile.name} hasn't shared any posts yet.`}
          </p>
        </div>
      ) : (
        <>
          {posts.map((post) => (
            <PostCard
              key={post._id}
              post={post}
              onPostUpdated={handlePostUpdated}
              onPostDeleted={handlePostDeleted}
            />
          ))}

          {pagination.hasMore && (
            <div className="pagination-bar">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={handleLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? (
                  <>
                    <span className="spinner spinner-dark" />
                    Loading...
                  </>
                ) : (
                  'Load more posts'
                )}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default ProfilePage;
