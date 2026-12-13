export default function Stats({ items }: { items: [string | number, string, string][] }) {
  return (
    <div className="stats">
      {items.map(([v, label, color]) => (
        <div className="stat" key={label}>
          <b className="num" style={{ color }}>{v}</b>
          <span>{label}</span>
        </div>
      ))}
    </div>
  );
}
