import { useState } from "react";

export function PostArt() {
  return (
    <div className="journal-art" aria-hidden="true">
      <div className="art-grain" />
      <div className="art-rings">
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} style={{ "--i": i } as React.CSSProperties} />
        ))}
      </div>
    </div>
  );
}

export default function PostCover({ src }: { src?: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="post-image">
      {src && !failed ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
        />
      ) : (
        <PostArt />
      )}
    </div>
  );
}
