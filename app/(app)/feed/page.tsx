export default function FeedPage() {
  return (
    <section className="view">
      <p className="muted" style={{ margin: "6px 4px 14px", fontSize: 15 }}>Everything you both logged, newest first.</p>
      <div className="feed">
        <div className="card">
          <p className="empty">Nothing here yet. Meal photos and workouts from both of you show up here, ready for reactions and comments.</p>
        </div>
      </div>
    </section>
  );
}
