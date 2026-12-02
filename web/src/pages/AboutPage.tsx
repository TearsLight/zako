import { useEffect } from "react";
import { Asterisk } from "lucide-react";

export default function AboutPage() {
  useEffect(() => {
    document.title = "关于";
  }, []);
  return (
    <section className="about-page section-shell" aria-labelledby="about-title">
      <div className="about-symbol" aria-hidden="true">
        <Asterisk strokeWidth={0.65} />
      </div>
      <div className="about-copy glass-panel" data-reveal>
        <p className="about-eyebrow">AboutPage</p>
      </div>
    </section>
  );
}
