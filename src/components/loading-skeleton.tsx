export default function LoadingSkeleton() {
  return (
    <div className="loading-content" role="status">
      <span className="sr-only">Loading page</span>
      <div className="skeleton skeleton-title" />
      <div className="product-grid">
        {[1, 2, 3].map((n) => (
          <div className="skeleton skeleton-card" key={n} />
        ))}
      </div>
    </div>
  );
}
