import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api, { getErrorMessage } from '../api/axios';
import { useAuth } from '../context/AuthContext';
import Avatar from '../components/Avatar';
import CreatePostCard from '../components/CreatePostCard';
import PostCard from '../components/PostCard';
import PostSkeleton from '../components/PostSkeleton';

const PAGE_SIZE = 10;

const FeedPage = () => {
  const { user, stats, isAuthenticated } = useAuth();

  const [posts, setPosts] = useState([]);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    totalPages: 1,
    hasMore: false,
  });
  const [searchInput, setSearchInput] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');

  const fetchPosts = useCallback(
    async (pageNum = 1, append = false, searchTerm = '') => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const params = { page: pageNum, limit: PAGE_SIZE };
        if (searchTerm) params.search = searchTerm;

        const { data } = await api.get('/posts', { params });
        const incoming = data.posts || [];

        setPosts((prev) => {
          if (!append) return incoming;
          // Deduplicate in case a new post was prepended before loading next page
          const existingIds = new Set(prev.map((p) => p._id));
          return [...prev, ...incoming.filter((p) => !existingIds.has(p._id))];
        });

        setPagination(
          data.pagination || {
            total: incoming.length,
            totalPages: 1,
            hasMore: false,
          }
        );
        setPage(pageNum);
      } catch (err) {
        const msg = getErrorMessage(err, 'Failed to load feed.');
        setError(msg);
        if (append) toast.error(msg);
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    []
  );

  // Reload feed when search changes or login state flips (to refresh isLiked flags)
  useEffect(() => {
    fetchPosts(1, false, activeSearch);
  }, [fetchPosts, activeSearch, isAuthenticated]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setActiveSearch(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setActiveSearch('');
  };

  const handlePostCreated = (newPost) => {
    if (!activeSearch) {
      setPosts((prev) => [newPost, ...prev]);
      setPagination((prev) => ({ ...prev, total: prev.total + 1 }));
    } else {
      handleClearSearch();
    }
  };

  const handlePostUpdated = (updatedPost) => {
    setPosts((prev) =>
      prev.map((item) => (item._id === updatedPost._id ? updatedPost : item))
    );
  };

  const handlePostDeleted = (deletedId) => {
    setPosts((prev) => prev.filter((item) => item._id !== deletedId));
    setPagination((prev) => ({
      ...prev,
      total: Math.max(0, prev.total - 1),
    }));
  };

  const handleLoadMore = () => {
    if (!loadingMore && pagination.hasMore) {
      fetchPosts(page + 1, true, activeSearch);
    }
  };

  return (
    <div className="feed-layout">
      <section className="feed-column" aria-label="Public social feed">
        {isAuthenticated ? (
          <CreatePostCard onPostCreated={handlePostCreated} />
        ) : (
          <div className="guest-banner">
            <div>
              <h2>Welcome to SocialPlanet</h2>
              <p>Join the conversation — share updates, photos, likes, and comments.</p>
            </div>
            <div className="guest-banner-actions">
              <Link to="/signup" className="btn btn-white btn-sm">
                Create account
              </Link>
              <Link to="/login" className="btn btn-outline-white btn-sm">
                Log in
              </Link>
            </div>
          </div>
        )}

        <div className="feed-header">
          <h1 className="feed-heading">
            Social Feed
            {!loading && (
              <span className="feed-count-badge">
                {pagination.total} {pagination.total === 1 ? 'post' : 'posts'}
              </span>
            )}
          </h1>

          <form className="feed-filter-form" onSubmit={handleSearchSubmit}>
            <input
              type="text"
              className="feed-filter-input"
              placeholder="Filter posts..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              aria-label="Filter posts by text"
            />
            {activeSearch || searchInput ? (
              <button
                type="button"
                className="btn-icon"
                style={{ width: 28, height: 28 }}
                onClick={handleClearSearch}
                aria-label="Clear post filter"
              >
                <X size={14} />
              </button>
            ) : null}
            <button
              type="submit"
              className="btn-icon"
              style={{ width: 30, height: 30, color: 'var(--primary)' }}
              aria-label="Apply filter"
            >
              <Search size={15} />
            </button>
          </form>
        </div>

        {activeSearch && (
          <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)' }}>
            Showing posts matching <strong>&ldquo;{activeSearch}&rdquo;</strong>
          </div>
        )}

        {loading ? (
          <>
            <PostSkeleton />
            <PostSkeleton />
            <PostSkeleton />
          </>
        ) : error && posts.length === 0 ? (
          <div className="card state-card">
            <div className="state-icon error">
              <AlertCircle size={26} />
            </div>
            <h3>Couldn&apos;t load the feed</h3>
            <p>{error}</p>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => fetchPosts(1, false, activeSearch)}
            >
              <RefreshCw size={15} />
              Try again
            </button>
          </div>
        ) : posts.length === 0 ? (
          <div className="card state-card">
            <div className="state-icon">
              <Sparkles size={26} />
            </div>
            <h3>{activeSearch ? 'No matching posts' : 'No posts yet'}</h3>
            <p>
              {activeSearch
                ? 'Try clearing your filter or searching for a different keyword.'
                : isAuthenticated
                ? 'Be the first to share something with the community!'
                : 'Sign up or log in to publish the very first post.'}
            </p>
            {activeSearch ? (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={handleClearSearch}
              >
                Clear filter
              </button>
            ) : (
              !isAuthenticated && (
                <Link to="/signup" className="btn btn-primary btn-sm">
                  Get started
                </Link>
              )
            )}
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

            <div className="pagination-bar">
              <span className="pagination-info">
                Showing {posts.length} of {pagination.total}{' '}
                {pagination.total === 1 ? 'post' : 'posts'}
              </span>
              {pagination.hasMore && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleLoadMore}
                  disabled={loadingMore}
                >
                  {loadingMore ? (
                    <>
                      <span className="spinner spinner-dark" />
                      Loading more...
                    </>
                  ) : (
                    'Load more posts'
                  )}
                </button>
              )}
            </div>
          </>
        )}
      </section>

      {/* Desktop Right Sidebar */}
      <aside className="feed-sidebar" aria-label="Community info">
        {isAuthenticated ? (
          <div className="card sidebar-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Avatar name={user?.name} seed={user?._id} size={46} />
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 700,
                    fontSize: '0.98rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {user?.name}
                </div>
                <div
                  style={{
                    fontSize: '0.8rem',
                    color: 'var(--text-muted)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {user?.email}
                </div>
              </div>
            </div>

            <div className="sidebar-stats">
              <div className="sidebar-stat">
                <div className="sidebar-stat-value">{stats.postsCount}</div>
                <div className="sidebar-stat-label">Posts</div>
              </div>
              <div className="sidebar-stat">
                <div className="sidebar-stat-value">{stats.totalLikes}</div>
                <div className="sidebar-stat-label">Likes</div>
              </div>
              <div className="sidebar-stat">
                <div className="sidebar-stat-value">{stats.totalComments}</div>
                <div className="sidebar-stat-label">Comments</div>
              </div>
            </div>

            <Link
              to="/profile"
              className="btn btn-secondary btn-sm btn-block"
              style={{ marginTop: 14 }}
            >
              View my profile
            </Link>
          </div>
        ) : (
          <div className="card sidebar-card">
            <h3 className="sidebar-title">
              <Users size={17} color="var(--primary)" />
              Join the Community
            </h3>
            <p className="sidebar-text">
              Create an account in seconds to share thoughts, upload photos, like
              posts, and leave comments.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Link to="/signup" className="btn btn-primary btn-sm btn-block">
                Sign up free
              </Link>
              <Link to="/login" className="btn btn-secondary btn-sm btn-block">
                Log in
              </Link>
            </div>
          </div>
        )}

        <div className="card sidebar-card">
          <h3 className="sidebar-title">
            <Sparkles size={17} color="var(--primary)" />
            Highlights
          </h3>
          <ul className="sidebar-tips">
            <li>
              <span className="sidebar-tip-dot" />
              Post text, an image, or both — instant live feed updates.
            </li>
            <li>
              <span className="sidebar-tip-dot" />
              Click the like count on any post to see who liked it.
            </li>
            <li>
              <span className="sidebar-tip-dot" />
              Use the top search bar to find members and view their profiles.
            </li>
            <li>
              <span className="sidebar-tip-dot" />
              Click any photo to view it full-screen in the lightbox.
            </li>
          </ul>
        </div>
      </aside>
    </div>
  );
};

export default FeedPage;
