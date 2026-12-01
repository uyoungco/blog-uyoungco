import { motion, useReducedMotion } from 'motion/react';
import { useState } from 'react';
import { SITE_DESCRIPTION, SITE_TITLE } from '../../consts';
import { friends } from '../../data/site';
import CopyButton from './CopyButton';

export default function Friends({ site }: { site: string }) {
  const [group, setGroup] = useState('全部');
  const reduceMotion = useReducedMotion();
  const groups = ['全部', ...new Set(friends.map((friend) => friend.group))];
  const fields = [
    ['站点名称', SITE_TITLE],
    ['站点地址', site],
    ['头像', new URL('/images/avatar.jpg', site).href],
    ['简介', SITE_DESCRIPTION],
    ['RSS', new URL('/rss.xml', site).href],
  ];
  const exchange = fields.map(([name, value]) => `${name}：${value}`).join('\n');

  return (
    <div className="coop-stage">
      <div className="coop-backdrop" aria-hidden="true" />
      <div className="wrap">
        <section className="coop-hero" aria-labelledby="coop-main-title">
          <div className="coop-hero-grid">
            <div className="coop-hero-left">
              <div className="coop-kicker-row">
                <span className="coop-badge-tag">COOP // BOND SYSTEM</span>
              </div>
              <h1 className="coop-title" id="coop-main-title">
                <span className="coop-title-ransom" aria-hidden="true">
                  {[...'CONFIDANTS'].map((char, index) => (
                    <span
                      key={index}
                      className={['ch-invert', 'ch-tilt-r', 'ch-tilt-l', 'ch-red'][index % 4]}
                    >
                      {char}
                    </span>
                  ))}
                </span>
                <span className="coop-title-cn">
                  协助人 <i>★</i> 友链契约
                </span>
              </h1>
              <p className="coop-oath">每一张塔罗牌背后，都是一个值得访问的站点。</p>
            </div>
          </div>
        </section>
        <div className="p5-friend-filters" role="group" aria-label="按分组筛选友链">
          {groups.map((name) => (
            <button
              className="coop-tab"
              type="button"
              aria-pressed={name === group}
              key={name}
              onClick={() => setGroup(name)}
            >
              <span>{name}</span>
            </button>
          ))}
        </div>
        <section className="coop-roster-section" aria-label="协助人友链">
          <ul className="coop-card-grid">
            {friends
              .filter((friend) => group === '全部' || group === friend.group)
              .map((friend) => (
                <motion.li
                  className="coop-card-item"
                  key={friend.url}
                  whileHover={reduceMotion ? undefined : { y: -5 }}
                >
                  <a className="coop-card" href={friend.url} target="_blank" rel="noopener noreferrer">
                    <div className="coop-card-surface">
                      <div className="coop-card-watermark" aria-hidden="true" />
                      <div className="coop-card-sheen" aria-hidden="true" />
                      <div className="coop-arcana-bar">
                        <div className="coop-arcana-left">
                          <span className="coop-arcana-num">IX</span>
                          <div className="coop-arcana-names">
                            <span className="coop-arcana-en">{friend.arcanaEn}</span>
                            <span className="coop-arcana-zh">{friend.arcana}</span>
                          </div>
                        </div>
                        <span className="coop-group-chip">{friend.group}</span>
                      </div>
                      <div className="coop-card-body">
                        <div className="coop-identity">
                          <div className="coop-id-meta">
                            <h2 className="coop-site-name">{friend.name}</h2>
                            <span className="coop-site-host">{new URL(friend.url).hostname}</span>
                          </div>
                        </div>
                        <div className="coop-ability-box">
                          <p className="coop-site-desc">{friend.description}</p>
                        </div>
                      </div>
                      <div className="coop-card-footer">
                        <span className="coop-rank-text">RANK {friend.rank}</span>
                        <span className="coop-visit-cta" aria-hidden="true">
                          访问 ▸
                        </span>
                      </div>
                    </div>
                  </a>
                </motion.li>
              ))}
          </ul>
        </section>
        <section className="coop-contract-section" aria-labelledby="contract-heading">
          <div className="coop-section-header">
            <h2 className="coop-section-title" id="contract-heading">
              <span>缔结新契约 · 交换友链</span>
            </h2>
          </div>
          <div className="coop-dossier">
            <div className="coop-dossier-head">
              <div className="coop-host-avatar">
                <img src="/images/avatar.jpg" alt="" loading="lazy" />
              </div>
              <div className="coop-dossier-title-group">
                <h3>{SITE_TITLE} · 怪盗档案卡</h3>
              </div>
            </div>
            <ul className="coop-info-list">
              {fields.map(([name, value]) => (
                <li className="coop-info-row" key={name}>
                  <div className="coop-info-content">
                    <span className="coop-info-key">{name}</span>
                    <span className="coop-info-val">{value}</span>
                  </div>
                  <CopyButton value={value} className="coop-copy-btn" />
                </li>
              ))}
            </ul>
            <div className="p5-contract-actions">
              <CopyButton value={exchange} className="coop-copy-btn" label="复制全部信息" />
              <a className="more-link" href="mailto:hello@uyoung.co?subject=交换友链">
                发送友链申请 →
              </a>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
