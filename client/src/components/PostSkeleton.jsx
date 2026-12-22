const PostSkeleton = () => (
  <div className="card post-card" aria-hidden="true">
    <div className="post-header">
      <div className="post-author" style={{ flex: 1 }}>
        <div className="skeleton skeleton-circle" style={{ width: 42, height: 42 }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
          <div className="skeleton" style={{ width: '34%', height: 14 }} />
          <div className="skeleton" style={{ width: '20%', height: 11 }} />
        </div>
      </div>
    </div>
    <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="skeleton" style={{ width: '92%', height: 14 }} />
      <div className="skeleton" style={{ width: '68%', height: 14 }} />
    </div>
    <div className="skeleton" style={{ width: '100%', height: 220, marginTop: 14, borderRadius: 12 }} />
    <div style={{ display: 'flex', gap: 12, marginTop: 14 }}>
      <div className="skeleton" style={{ flex: 1, height: 34, borderRadius: 10 }} />
      <div className="skeleton" style={{ flex: 1, height: 34, borderRadius: 10 }} />
    </div>
  </div>
);

export default PostSkeleton;
