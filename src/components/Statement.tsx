import { Check, Clipboard } from "lucide-react";
import { useState } from "react";

export const statement = [
  "SELECT id, total, created_at",
  "FROM planscope_orders",
  "WHERE customer_id = 4242 AND status = 'paid'",
  "ORDER BY created_at DESC",
  "LIMIT 20;",
].join("\n");
export const capture = "EXPLAIN (ANALYZE, BUFFERS, FORMAT JSON)\n" + statement;

export function Statement({ text, file }: { text: string; file: string }) {
  const [message, setMessage] = useState("Copy SQL");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Copied");
    } catch {
      setMessage("Select SQL to copy");
    }
    setTimeout(() => setMessage("Copy SQL"), 2500);
  };
  return (
    <div className="statement">
      <div className="statement-bar">
        <span>{file}</span>
        <button onClick={copy}>
          {message === "Copied" ? <Check size={14} /> : <Clipboard size={14} />}
          <span aria-live="polite">{message}</span>
        </button>
      </div>
      <pre>
        <code>
          {text
            .split(
              /(\b(?:SELECT|FROM|WHERE|JOIN|AS|GROUP BY|ORDER BY|AND|DESC|LIMIT|CREATE INDEX|ON|EXPLAIN|ANALYZE|BUFFERS|FORMAT|JSON)\b|'[^']+'|\b\d+\b)/g,
            )
            .map((token, i) =>
              i % 2 ? (
                <span key={i} className={/^[A-Z]/.test(token) ? "sql-keyword" : "sql-literal"}>
                  {token}
                </span>
              ) : (
                token
              ),
            )}
        </code>
      </pre>
    </div>
  );
}
