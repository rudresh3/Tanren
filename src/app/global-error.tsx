"use client";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en" className="dark">
      <body style={{ background: "#0B0B0D", color: "#fff", fontFamily: "-apple-system, system-ui, sans-serif", margin: 0 }}>
        <div style={{ minHeight: "100dvh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
          <div>
            <h1 style={{ fontSize: 22, fontWeight: 700 }}>Tanren hit a problem</h1>
            <p style={{ color: "#8e8e95", marginTop: 8, fontSize: 14 }}>Your data is stored on this device and is not affected.</p>
            {error.digest ? <p style={{ color: "#5f5f66", marginTop: 8, fontSize: 11 }}>Ref {error.digest}</p> : null}
            <button onClick={reset} style={{ marginTop: 24, height: 48, padding: "0 20px", borderRadius: 14, background: "#C6FF45", color: "#0B0B0D", fontWeight: 600, border: 0 }}>
              Reload
            </button>
          </div>
        </div>
      </body>
    </html>
  );
}
