export default function ComingSoon({ what }: { what: string }) {
  return (
    <div className="note">
      <span>
        <small>Preview</small>
        {what}
      </span>
    </div>
  );
}
