import { ArrowRight, Download, TriangleAlert } from "lucide-react";
import { Statement, capture } from "./Statement";

interface Props {
  openImport: () => void;
  downloadSetup: () => void;
}
export function Guide({ openImport, downloadSetup }: Props) {
  return (
    <div className="guide-content">
      <div className="page-heading">
        <h1>Capture instructions</h1>
        <p>Export a single PostgreSQL statement as JSON for inspection.</p>
      </div>
      <section className="panel guide-panel">
        <h2>Capture your query</h2>
        <p>
          In your PostgreSQL client, add the first line of this example before your query. Copy the JSON
          result or save it to a file.
        </p>
        <p className="caution">
          <TriangleAlert size={17} /> ANALYZE runs the statement in your database. Use a read-only query
          you understand.
        </p>
        <Statement text={capture} file="capture.sql" />
        <p>
          Use <code>EXPLAIN (FORMAT JSON)</code> for estimates without execution. Add{" "}
          <code>TIMING OFF</code> to an ANALYZE capture for row counts without node timings.
        </p>
        <button className="primary-button" onClick={openImport}>
          I have a plan <ArrowRight size={15} />
        </button>
      </section>
      <section className="panel guide-panel">
        <h2>Reproduce the sample</h2>
        <p>
          The sample looks up the 20 latest paid orders for one customer in 200,000 rows. The first
          capture scans the whole table. Adding a composite index changes the scan strategy.
        </p>
        <Statement
          text={
            "CREATE INDEX planscope_orders_lookup\nON planscope_orders\n(customer_id, status, created_at DESC);"
          }
          file="index.sql"
        />
        <dl className="experiment-results">
          <div>
            <dt>Before index</dt>
            <dd>21.659 ms</dd>
          </div>
          <div>
            <dt>After index</dt>
            <dd>0.313 ms</dd>
          </div>
          <div>
            <dt>Engine</dt>
            <dd>PostgreSQL 18.6 / PGlite 0.5.9</dd>
          </div>
        </dl>
        <p>
          These are single local runs. Compare repeated captures with equivalent data, configuration and
          cache conditions. The script also joins orders with 10,000 customers to measure revenue in four
          regions. Run it in an empty test database.
        </p>
        <button className="secondary-button" onClick={downloadSetup}>
          <Download size={15} /> Download experiment SQL
        </button>
      </section>
    </div>
  );
}
