import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { ChevronDown, Paperclip } from 'lucide-react';
import type about from '../../data/about.json';
import { themeImage } from '../../data/site';
import CopyButton from './CopyButton';

function ClassifiedText({ text, reveal }: { text: string; reveal: boolean }) {
  return text.split(/(\[\[redact:[^\]]+\]\]|\*\*[^*]+\*\*)/g).map((segment, index) => {
    if (segment.startsWith('[[redact:'))
      return <Redaction key={index} text={segment.slice(9, -2)} reveal={reveal} />;
    if (segment.startsWith('**')) return <strong key={index}>{segment.slice(2, -2)}</strong>;
    return segment;
  });
}

function Redaction({ text, reveal }: { text: string; reveal: boolean }) {
  const [open, setOpen] = useState(false);
  const visible = reveal || open;
  return (
    <button
      className="p5-redaction"
      type="button"
      aria-pressed={visible}
      aria-label={visible ? undefined : '解密涂黑文本'}
      onClick={() => setOpen(!open)}
    >
      {text}
    </button>
  );
}

export default function About({ data }: { data: typeof about }) {
  const [reveal, setReveal] = useState(false);
  const [question, setQuestion] = useState<number | null>(0);
  const [stat, setStat] = useState(0);
  const reduceMotion = useReducedMotion();
  const { subject } = data;
  const currentStat = data.stats[stat];

  return (
    <div className="ir-scene">
      <div className="ir-backdrop" aria-hidden="true">
        <img
          className="ir-backdrop-photo"
          src={`${themeImage}/backgrounds/interrogation-room-bg.jpg`}
          alt=""
        />
        <div className="ir-backdrop-spotlight" />
        <div className="ir-backdrop-grid" />
      </div>
      <div className="ir-container" id="top">
        <div className="ir-telemetry-bar">
          <div className="ir-telemetry-left">
            <span className="ir-cam-tag">{data.camera_id}</span>
            <span>{data.room_label}</span>
          </div>
          <span className="ir-case-chip">
            <span>CASE NO. {data.case_no}</span>
          </span>
        </div>
        <section className="ir-hero-header" aria-labelledby="ir-page-title">
          <div className="ir-hero-title-group">
            <h1 className="ir-hero-title" id="ir-page-title">
              特别审讯室<span className="ir-hero-title-accent">绝密嫌疑人档案</span>
            </h1>
          </div>
          <button
            type="button"
            className="ir-btn-slash"
            aria-pressed={reveal}
            onClick={() => setReveal(!reveal)}
          >
            {reveal ? '恢复遮盖' : '全部解密'}
          </button>
        </section>
        <section className="ir-dossier-folder" aria-label="嫌疑人基础档案">
          <div className="ir-folder-tabs">
            <span className="ir-folder-tab">FILE #{data.case_no}</span>
            <span className="ir-folder-tab ir-folder-tab--sub">PROSECUTOR: {data.prosecutor}</span>
          </div>
          <div className="ir-dossier-card">
            <div className="ir-classified-stamp" aria-hidden="true">
              <span className="ir-stamp-cn">{data.stamp_cn}</span>
              <span className="ir-stamp-en">{data.stamp_en}</span>
            </div>
            <div className="ir-mugshot-col">
              <div className="ir-mugshot-frame">
                <Paperclip className="ir-paperclip" aria-hidden="true" />
                <div className="ir-mugshot-viewport">
                  <img className="ir-mugshot-img" src={subject.avatar} alt={`${subject.codename} 的头像`} />
                </div>
                <div className="ir-mugshot-caption">
                  <span>{subject.codename}</span>
                  <span className="ir-mugshot-id">{data.case_no}</span>
                </div>
              </div>
            </div>
            <div className="ir-intel-col">
              <header className="ir-intel-head">
                <div className="ir-subject-name-row">
                  <h2 className="ir-subject-name">{subject.codename}</h2>
                  <span className="ir-subject-alias">{subject.alias}</span>
                </div>
              </header>
              <dl className="ir-intel-grid">
                {subject.fields.map((field) => (
                  <div
                    className={`ir-intel-item${field.wide ? ' ir-intel-item--wide' : ''}`}
                    key={field.label}
                  >
                    <dt>{field.label}</dt>
                    <dd>
                      <ClassifiedText text={field.value} reveal={reveal} />
                    </dd>
                  </div>
                ))}
              </dl>
              <blockquote className="ir-manifesto">
                <ClassifiedText text={subject.manifesto} reveal={reveal} />
              </blockquote>
            </div>
          </div>
        </section>
        <section className="ir-transcript-section" aria-labelledby="ir-transcript-title">
          <header className="ir-section-head">
            <h2 className="ir-section-title" id="ir-transcript-title">
              检方审讯笔录
            </h2>
          </header>
          <div className="p5-transcripts">
            {data.interrogations.map((item, index) => (
              <article
                className={`ir-qa-card${question === index ? ' is-open is-active' : ''}`}
                key={item.timestamp}
              >
                <button
                  type="button"
                  className="ir-qa-question-btn"
                  aria-expanded={question === index}
                  aria-controls={`ir-qa-${index}`}
                  onClick={() => setQuestion(question === index ? null : index)}
                >
                  <span className="ir-qa-qtext">
                    <span className="ir-qa-qline">{item.question}</span>
                    <span className="ir-qa-qmeta">
                      {item.topic} · {item.timestamp}
                    </span>
                  </span>
                  <ChevronDown className="ir-qa-chevron" aria-hidden="true" />
                </button>
                <div id={`ir-qa-${index}`} hidden={question !== index} className="p5-qa-response">
                  {item.answer.map((text) => (
                    <p key={text}>
                      <ClassifiedText text={text} reveal={reveal} />
                    </p>
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>
        <div className="ir-profile-exhibits-grid">
          <section className="ir-panel">
            <header className="ir-section-head">
              <h2 className="ir-section-title">心理评估侧写</h2>
            </header>
            <div className="ir-stat-chips">
              {data.stats.map(({ label, value }, index) => (
                <button
                  type="button"
                  key={label}
                  className={`ir-stat-chip${stat === index ? ' is-active' : ''}`}
                  aria-pressed={stat === index}
                  onClick={() => setStat(index)}
                >
                  {label} {value}
                </button>
              ))}
            </div>
            <div className="ir-stat-inspector" aria-live="polite">
              <div className="ir-stat-inspector-top">
                <span className="ir-stat-inspector-name">{currentStat.label}</span>
                <span className="ir-stat-inspector-rank">
                  RANK {currentStat.rank} · {currentStat.value}/100
                </span>
              </div>
              <div className="ir-stat-inspector-bar">
                <motion.div
                  className="ir-stat-inspector-fill"
                  initial={false}
                  animate={{ width: `${currentStat.value}%` }}
                  transition={{ duration: reduceMotion ? 0 : 0.3 }}
                />
              </div>
              <p className="ir-stat-inspector-note">{currentStat.note}</p>
            </div>
          </section>
          <section className="ir-panel">
            <header className="ir-section-head">
              <h2 className="ir-section-title">涉案物证</h2>
            </header>
            <div className="p5-evidence">
              {data.exhibits.map((item) => (
                <article className="ir-exhibit-card" key={item.code}>
                  <h3 className="ir-exhibit-title">
                    {item.url ? <a href={item.url}>{item.title}</a> : item.title}
                  </h3>
                  <p>{item.description}</p>
                </article>
              ))}
            </div>
          </section>
        </div>
        <div className="ir-bottom-grid">
          <section className="ir-panel">
            <header className="ir-section-head">
              <h2 className="ir-section-title">行动轨迹</h2>
            </header>
            <ol className="p5-about-timeline">
              {data.timeline.map((item) => (
                <li key={item.code}>
                  <small>{item.date}</small>
                  <h3 className="ir-timeline-title">{item.title}</h3>
                  <p>{item.detail}</p>
                </li>
              ))}
            </ol>
          </section>
          <section className="ir-panel">
            <header className="ir-section-head">
              <h2 className="ir-section-title">联络暗号</h2>
            </header>
            <ul className="p5-about-channels">
              {data.channels.map((item) => (
                <li key={item.icon}>
                  <span>
                    <strong>{item.label.split(' // ')[1]}</strong>
                    <small>{item.display}</small>
                  </span>
                  {item.copyValue ? (
                    <CopyButton value={item.copyValue} label={item.actionText} className="ir-btn-slash" />
                  ) : (
                    <a className="ir-btn-slash" href={item.url}>
                      {item.actionText}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
