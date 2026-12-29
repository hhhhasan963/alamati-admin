import { Hero } from '../components/ui.jsx';
import { CHANGELOG } from '../version.js';

export default function Changelog({ go }) {
  return (
    <div className="page">
      <Hero title="سجل التغييرات" sub="ما الجديد في كل إصدار" back={() => go('/more')} />
      {CHANGELOG.map((c, i) => (
        <section className="card" key={c.v}>
          <h2><bdi dir="ltr">v{c.v}</bdi> <span className="field-h">· {c.date}{i === 0 ? ' · الحالي' : ''}</span></h2>
          <ul className="clog">{c.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </section>
      ))}
    </div>
  );
}
