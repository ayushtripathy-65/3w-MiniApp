import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Globe,
  Home,
  LogIn,
  LogOut,
  Search,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { formatFullDate } from '../utils/formatTime';
import Avatar from './Avatar';

const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const searchWrapRef = useRef(null);

  // Close search dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (searchWrapRef.current && !searchWrapRef.current.contains(event.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Debounced user search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setSearching(false);
      return undefined;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const { data } = await api.get('/auth/users/search', {
          params: { q: trimmed },
        });
        setResults(data.users || []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 280);

    return () => clearTimeout(timer);
  }, [query]);

  const handleLogout = () => {
    logout();
    toast.success('You have been logged out.');
    navigate('/login');
  };

  const handleSelectUser = (userId) => {
    setShowDropdown(false);
    setQuery('');
    navigate(`/profile/${userId}`);
  };

  return (
    <>
      <header className="navbar">
        <div className="navbar-inner">
          <Link to="/" className="brand" aria-label="SocialPlanet home">
            <span className="brand-badge">
              <Globe size={20} strokeWidth={2.4} />
            </span>
            <span className="brand-text">
              Social<span className="brand-accent">Planet</span>
            </span>
          </Link>

          <div className="nav-search-wrap" ref={searchWrapRef}>
            <Search size={16} className="nav-search-icon" />
            <input
              type="text"
              className="nav-search-input"
              placeholder="Search people..."
              value={query}
              onFocus={() => setShowDropdown(true)}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowDropdown(true);
              }}
              aria-label="Search users"
            />
            {query && (
              <button
                type="button"
                className="nav-search-clear"
                onClick={() => {
                  setQuery('');
                  setResults([]);
                }}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}

            {showDropdown && query.trim() && (
              <div className="search-dropdown">
                {searching ? (
                  <div className="search-dropdown-empty">Searching users...</div>
                ) : results.length === 0 ? (
                  <div className="search-dropdown-empty">
                    No users found for &ldquo;{query.trim()}&rdquo;
                  </div>
                ) : (
                  results.map((person) => (
                    <button
                      type="button"
                      key={person._id}
                      className="search-dropdown-item"
                      style={{ width: '100%', border: 'none', background: 'transparent', textAlign: 'left' }}
                      onClick={() => handleSelectUser(person._id)}
                    >
                      <Avatar name={person.name} seed={person._id} size={34} />
                      <span className="search-dropdown-meta">
                        <span className="search-dropdown-name">{person.name}</span>
                        <span className="search-dropdown-sub">
                          Joined {formatFullDate(person.createdAt, false)}
                        </span>
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <nav className="nav-links" aria-label="Main navigation">
            <NavLink to="/" end className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <Home size={17} />
              Feed
            </NavLink>

            {isAuthenticated ? (
              <>
                <Link to="/profile" className="nav-user-pill">
                  <Avatar name={user?.name} seed={user?._id} size={28} />
                  <span className="nav-user-name">{user?.name}</span>
                </Link>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={handleLogout}
                  title="Log out"
                >
                  <LogOut size={16} />
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link to="/login" className="btn btn-ghost btn-sm">
                  <LogIn size={16} />
                  Log in
                </Link>
                <Link to="/signup" className="btn btn-primary btn-sm">
                  <UserPlus size={16} />
                  Sign up
                </Link>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* Mobile Bottom Navigation (inspired by TaskPlanet) */}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        <NavLink to="/" end className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
          <Home size={20} />
          <span>Feed</span>
        </NavLink>

        {isAuthenticated ? (
          <>
            <NavLink to="/profile" className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
              <User size={20} />
              <span>Profile</span>
            </NavLink>
            <button type="button" className="bottom-nav-item" onClick={handleLogout}>
              <LogOut size={20} />
              <span>Logout</span>
            </button>
          </>
        ) : (
          <>
            <NavLink to="/login" className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
              <LogIn size={20} />
              <span>Log in</span>
            </NavLink>
            <NavLink to="/signup" className={({ isActive }) => `bottom-nav-item ${isActive ? 'active' : ''}`}>
              <UserPlus size={20} />
              <span>Sign up</span>
            </NavLink>
          </>
        )}
      </nav>
    </>
  );
};

export default Navbar;
