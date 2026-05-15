"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Treemap, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';

const Icons = {
  Activity: () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>,
  Globe: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>,
  Zap: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>,
  Code: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>,
  CheckCircle: () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--pass)" strokeWidth="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>,
  AlertTriangle: () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--warn)" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>,
  XCircle: () => <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--fail)" strokeWidth="2"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>,
  Monitor: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="2" y="3" width="20" height="14" rx="2" ry="2"></rect><line x1="8" y1="21" x2="16" y2="21"></line><line x1="12" y1="17" x2="12" y2="21"></line></svg>,
  Smartphone: () => <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="5" y="2" width="14" height="20" rx="2" ry="2"></rect><line x1="12" y1="18" x2="12.01" y2="18"></line></svg>
};

const PhoneMockup = ({ title, children }: { title: string, children: React.ReactNode }) => (
  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
    <div style={{ fontSize: '13px', fontWeight: 700, color: '#4b5563', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{title}</div>
    <div className="no-scrollbar" style={{ width: '300px', height: '600px', border: '10px solid #111827', borderRadius: '32px', overflowY: 'auto', background: '#f3f4f6', boxShadow: '0 20px 40px -12px rgba(0,0,0,0.25)', position: 'relative' }}>
      <div style={{ position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)', width: '90px', height: '24px', background: '#111827', borderBottomLeftRadius: '12px', borderBottomRightRadius: '12px', zIndex: 100 }}></div>
      <div style={{ padding: '10px 20px 6px 20px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', fontWeight: 700, color: '#000', position: 'sticky', top: 0, background: '#f3f4f6', zIndex: 50 }}>
        <div style={{marginLeft: '8px'}}>9:41</div>
        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21L15.6 16.2C14.6 15.4 13.4 15 12 15C10.6 15 9.4 15.4 8.4 16.2L12 21ZM12 3C7.95 3 4.21 4.5 1.2 7.1L3.6 10.3C5.9 8.2 8.8 7 12 7C15.2 7 18.1 8.2 20.4 10.3L22.8 7.1C19.79 4.5 16.05 3 12 3Z"/></svg>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M15.67 4H14V2h-4v2H8.33C7.6 4 7 4.6 7 5.33v15.33C7 21.4 7.6 22 8.33 22h7.33c.74 0 1.34-.6 1.34-1.33V5.33C17 4.6 16.4 4 15.67 4z"/></svg>
        </div>
      </div>
      <div style={{ padding: '16px' }}>
        {children}
      </div>
    </div>
  </div>
);

const SchemaValidator = ({ script }: { script: { raw: string, parsed: any[] } }) => {
  const [path, setPath] = useState<{name: string, obj: any}[]>([{ name: 'Root', obj: script.parsed }]);
  const [selectedLine, setSelectedLine] = useState<number | null>(null);
  const codeRef = useRef<HTMLDivElement>(null);
  
  const currentObj = path[path.length - 1].obj;
  const lines = script.raw.split('\n');
  const isMinified = lines.length <= 2;
  const displayLines = isMinified ? JSON.stringify(script.parsed, null, 2).split('\n') : lines;
  
  const handleDrillDown = (key: string, val: any) => {
    setPath([...path, { name: key, obj: val }]);
    highlightKeyInRaw(key);
  };
  
  const handleBack = (index: number) => {
    setPath(path.slice(0, index + 1));
    if (index === 0) setSelectedLine(null);
  };
  
  const highlightKeyInRaw = (key: string) => {
    const searchKey = `"${key}"`;
    const lineIdx = displayLines.findIndex(l => l.includes(searchKey));
    if (lineIdx !== -1) {
      setSelectedLine(lineIdx);
      if (codeRef.current) {
         codeRef.current.scrollTop = Math.max(0, lineIdx * 20 - 100);
      }
    }
  };

  const renderEntries = (obj: any) => {
    if (Array.isArray(obj)) {
      return obj.map((val, i) => renderRow(`[${i}]`, val));
    } else if (typeof obj === 'object' && obj !== null) {
      return Object.entries(obj).filter(([k]) => k !== '@context').map(([k, v]) => renderRow(k, v));
    }
    return null;
  };
  
  const renderRow = (k: string, v: any) => {
    const isObject = typeof v === 'object' && v !== null;
    return (
      <div key={k} style={{ display: 'flex', padding: '12px 16px', borderBottom: '1px solid #f3f4f6', alignItems: 'center', cursor: isObject ? 'pointer' : 'default', transition: 'background 0.2s' }} 
           onMouseEnter={(e) => isObject && (e.currentTarget.style.background = '#eff6ff')} 
           onMouseLeave={(e) => isObject && (e.currentTarget.style.background = 'transparent')}
           onClick={() => isObject && handleDrillDown(k, v)}>
         <div style={{ width: '180px', color: '#4b5563', fontWeight: 600, fontSize: '13px' }}>{k}</div>
         <div style={{ flex: 1, color: isObject ? '#3b82f6' : '#111827', fontSize: '13px', wordBreak: 'break-word', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: isObject ? 600 : 400 }}>{isObject ? (Array.isArray(v) ? `Array [${v.length}]` : (v['@type'] || 'Object')) : String(v)}</span>
            {isObject && <span style={{ color: '#9ca3af', fontSize: '16px' }}>&rarr;</span>}
         </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', border: '1px solid #e5e7eb', borderRadius: '12px', overflow: 'hidden', minHeight: '500px', marginBottom: '20px', boxShadow: '0 4px 6px -1px rgba(0,0,0,0.05)' }}>
      {/* LEFT PANE - RAW HTML */}
      <div style={{ flex: '1 1 400px', height: '500px', background: '#1e1e1e', overflowY: 'auto', borderRight: '1px solid #e5e7eb', position: 'relative' }} ref={codeRef}>
         <div style={{ position: 'sticky', top: 0, background: '#2d2d2d', padding: '12px 16px', color: '#fff', fontSize: '12px', fontWeight: 600, zIndex: 10, display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Icons.Code /> {isMinified ? 'Auto-Formatted JSON-LD (Original was minified)' : 'Raw JSON-LD'}
         </div>
         <div style={{ padding: '16px 0' }}>
           {displayLines.map((line, i) => (
             <div key={i} style={{ display: 'flex', fontSize: '13px', fontFamily: 'monospace', lineHeight: '20px', background: selectedLine === i ? 'rgba(59, 130, 246, 0.4)' : 'transparent', transition: 'background 0.3s' }}>
                <div style={{ width: '40px', color: '#858585', textAlign: 'right', paddingRight: '16px', userSelect: 'none' }}>{i + 1}</div>
                <div style={{ color: selectedLine === i ? '#fff' : '#d4d4d4', whiteSpace: 'pre-wrap', wordBreak: 'break-all', paddingRight: '16px' }}>{line}</div>
             </div>
           ))}
         </div>
      </div>
      
      {/* RIGHT PANE - GUI */}
      <div style={{ flex: '1 1 400px', height: '500px', background: 'white', overflowY: 'auto', display: 'flex', flexDirection: 'column' }}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid #e5e7eb', background: '#f9fafb', position: 'sticky', top: 0, zIndex: 10, boxShadow: '0 1px 2px rgba(0,0,0,0.05)' }}>
           {/* BREADCRUMBS */}
           <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', fontSize: '13px' }}>
             {path.map((p, i) => (
               <React.Fragment key={i}>
                 {i > 0 && <span style={{ color: '#9ca3af' }}>/</span>}
                 <button onClick={() => handleBack(i)} style={{ background: 'none', border: 'none', color: i === path.length - 1 ? '#111827' : '#3b82f6', fontWeight: i === path.length - 1 ? 700 : 500, cursor: 'pointer', padding: 0 }}>
                   {p.name}
                 </button>
               </React.Fragment>
             ))}
           </div>
        </div>
        <div style={{ flex: 1 }}>
          {renderEntries(currentObj)}
        </div>
      </div>
    </div>
  );
};

const Gauge = ({ score, label }: { score: number, label: string }) => {
  const colorClass = score >= 90 ? 'green' : score >= 50 ? 'yellow' : 'red';
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (score / 100) * circumference;
  
  return (
    <div className="score-circle">
      <div className="gauge">
        <svg viewBox="0 0 120 120">
          <circle cx="60" cy="60" r={radius} className="gauge-bg" />
          <circle cx="60" cy="60" r={radius} className={`gauge-fg ${colorClass}`} strokeDasharray={circumference} strokeDashoffset={strokeDashoffset} style={{ transition: 'stroke-dashoffset 1s ease-out' }} />
        </svg>
        <div className="gauge-text">{score || 0}</div>
      </div>
      <div className="score-label">{label}</div>
    </div>
  );
};

const RadarChart = ({ data }: { data: { label: string, score: number }[] }) => {
  const size = 300;
  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 40;
  const numPoints = data.length;
  const angleStep = (Math.PI * 2) / numPoints;

  const points = data.map((d, i) => {
    const angle = i * angleStep - Math.PI / 2;
    const distance = (d.score / 100) * radius;
    return `${cx + distance * Math.cos(angle)},${cy + distance * Math.sin(angle)}`;
  }).join(' ');

  const gridPoints = [0.25, 0.5, 0.75, 1].map(scale => {
    return data.map((_, i) => {
      const angle = i * angleStep - Math.PI / 2;
      return `${cx + scale * radius * Math.cos(angle)},${cy + scale * radius * Math.sin(angle)}`;
    }).join(' ');
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ overflow: 'visible' }}>
        {gridPoints.map((pts, i) => (
          <polygon key={`grid-${i}`} points={pts} fill="none" stroke="#e5e7eb" strokeWidth="1" strokeDasharray={i === 3 ? "0" : "4,4"} />
        ))}
        {data.map((_, i) => {
          const angle = i * angleStep - Math.PI / 2;
          return <line key={`axis-${i}`} x1={cx} y1={cy} x2={cx + radius * Math.cos(angle)} y2={cy + radius * Math.sin(angle)} stroke="#e5e7eb" strokeWidth="1" />;
        })}
        <polygon points={points} fill="rgba(59, 130, 246, 0.2)" stroke="#3b82f6" strokeWidth="2" style={{ transition: 'all 0.5s ease-out' }} />
        {data.map((d, i) => {
          const angle = i * angleStep - Math.PI / 2;
          const lx = cx + (radius + 25) * Math.cos(angle);
          const ly = cy + (radius + 25) * Math.sin(angle);
          return (
            <text key={`label-${i}`} x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" fontSize="12" fontWeight="700" fill="#4b5563">
              {d.label}
            </text>
          );
        })}
        {data.map((d, i) => {
          const angle = i * angleStep - Math.PI / 2;
          const dx = cx + (d.score / 100) * radius * Math.cos(angle);
          const dy = cy + (d.score / 100) * radius * Math.sin(angle);
          return <circle key={`dot-${i}`} cx={dx} cy={dy} r="4" fill="#2563eb" />;
        })}
      </svg>
    </div>
  );
};

const renderW3C = (w3cData: any) => {
  if (!w3cData) return <div style={{ color: '#64748b', fontSize: '0.9rem' }}>W3C validation data not available (Check API logs).</div>;
  if (!w3cData.messages || w3cData.messages.length === 0) return <div className="badge green">Document passed W3C Validation!</div>;
  
  const errors = w3cData.messages.filter((m: any) => m.type === 'error');
  const warnings = w3cData.messages.filter((m: any) => m.type === 'info' && m.subType === 'warning');
  const infos = w3cData.messages.filter((m: any) => m.type === 'info' && m.subType !== 'warning');
  
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
        <div className="badge red">{errors.length} Errors</div>
        <div className="badge yellow">{warnings.length} Warnings</div>
        <div className="badge" style={{ background: '#f1f5f9', color: '#475569' }}>{infos.length} Info</div>
      </div>
      <div style={{ maxHeight: '400px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '8px' }} className="no-scrollbar">
        <table style={{ width: '100%', fontSize: '0.85rem', textAlign: 'left', borderCollapse: 'collapse' }}>
          <thead style={{ background: '#f8fafc', position: 'sticky', top: 0 }}>
            <tr>
              <th style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)' }}>Type</th>
              <th style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)' }}>Line</th>
              <th style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)' }}>Message</th>
            </tr>
          </thead>
          <tbody>
            {w3cData.messages.slice(0, 50).map((m: any, i: number) => (
              <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <td style={{ padding: '12px', width: '80px', verticalAlign: 'top' }}>
                   {m.type === 'error' ? <span style={{ color: '#ef4444', fontWeight: 600 }}>Error</span> : m.subType === 'warning' ? <span style={{ color: '#f59e0b', fontWeight: 600 }}>Warning</span> : <span style={{ color: '#3b82f6', fontWeight: 600 }}>Info</span>}
                </td>
                <td style={{ padding: '12px', width: '60px', color: '#64748b', verticalAlign: 'top' }}>{m.lastLine || '-'}</td>
                <td style={{ padding: '12px', color: '#334155' }}>
                  <div style={{ fontWeight: 500, marginBottom: '4px' }}>{m.message}</div>
                  {m.extract && <code style={{ display: 'block', background: '#f1f5f9', padding: '6px', borderRadius: '4px', fontSize: '0.8em', color: '#0f172a', overflowX: 'auto', whiteSpace: 'pre-wrap' }}>{m.extract}</code>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {w3cData.messages.length > 50 && <div style={{ padding: '8px', textAlign: 'center', color: '#64748b', fontSize: '0.8rem', background: '#f8fafc' }}>Showing 50 of {w3cData.messages.length} issues</div>}
      </div>
    </div>
  );
};

export default function AppRouter() {
  const [appState, setAppState] = useState<'landing' | 'loading' | 'dashboard'>('landing');
  const [url, setUrl] = useState("");
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState("overview");
  const [deviceView, setDeviceView] = useState<'mobile' | 'desktop'>('desktop');
  const [loadingStep, setLoadingStep] = useState(0);
  const [metricFilter, setMetricFilter] = useState('All');

  const loadingSteps = [
    "Establishing secure connection to target URL...",
    "Booting headless Chromium engine...",
    "Capturing visual snapshots (Desktop & Mobile)...",
    "Extracting Core Web Vitals...",
    "Running Google Lighthouse API diagnostics...",
    "Parsing DOM tree for semantic landmarks...",
    "Validating JSON-LD & OpenGraph schemas...",
    "Compiling final report..."
  ];

  useEffect(() => {
    let interval: any;
    if (appState === 'loading') {
      setLoadingStep(0);
      interval = setInterval(() => {
        setLoadingStep(prev => (prev < loadingSteps.length - 1 ? prev + 1 : prev));
      }, 2000);
    }
    return () => clearInterval(interval);
  }, [appState]);

  const runAnalysis = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!url) return;

    setAppState('loading');
    setError(null);
    setData(null);
    
    try {
      const res = await fetch("/api/analyze", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: 'url', url }),
      });
      const text = await res.text();
      let json;
      try { json = JSON.parse(text); } catch (e) { throw new Error("Backend crashed."); }
      if (!res.ok) throw new Error(json.error || "Analysis failed");
      
      setData(json);
      setAppState('dashboard');
      setActiveTab('overview');
    } catch (err: any) {
      setError(err.message);
      setAppState('landing');
    }
  };

  if (appState === 'loading') {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="loader-wrap">
        <motion.div 
          animate={{ rotate: 360 }} 
          transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
          style={{ width: '80px', height: '80px', border: '2px solid rgba(255,255,255,0.1)', borderTopColor: 'var(--text)', borderRadius: '50%', marginBottom: '2.5rem' }}
        />
        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.2 }} className="loader-text">Analyzing Intelligence</motion.div>
        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4 }} className="loader-step">{loadingSteps[loadingStep]}</motion.div>
      </motion.div>
    );
  }

  if (appState === 'landing') {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }} className="landing-wrapper">
        <div className="bg-grid"></div>
        <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 }} className="hero-icon"><Icons.Activity /></motion.div>
        <motion.div initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4 }}><h1 className="hero-title">Omni-Diagnostics</h1></motion.div>
        <motion.p initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.5 }} className="hero-subtitle">Enter a URL to generate an exhaustive performance, SEO, and accessibility report with pinpoint DOM tracking in a high-density bento array.</motion.p>
        
        <motion.form initial={{ y: 20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6 }} onSubmit={runAnalysis} className="search-box">
          <input type="url" className="search-input" placeholder="https://example.com" value={url} onChange={(e) => setUrl(e.target.value)} required />
          <button type="submit" className="search-btn">Analyze</button>
        </motion.form>

        {error && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{ color: 'var(--fail)', marginTop: '1.5rem', fontWeight: 600 }}>{error}</motion.div>}
      </motion.div>
    );
  }

  const activeVitals = data.psiResults.failed ? null : data.psiResults[deviceView];

  const renderCruxMetric = (metric: any, title: string) => {
    if (!metric) return null;
    const category = metric.category; // 'FAST', 'AVERAGE', 'SLOW'
    const color = category === 'FAST' ? 'var(--pass)' : category === 'AVERAGE' ? 'var(--warn)' : 'var(--fail)';
    const distributions = metric.distributions;
    
    return (
      <div className="info-card" style={{ display: 'flex', flexDirection: 'column' }}>
        <h3 style={{ marginBottom: '0.25rem' }}>{title}</h3>
        <div style={{ fontSize: '2rem', fontWeight: 800, color, marginBottom: '1rem' }}>
          {metric.percentile >= 1000 ? `${(metric.percentile / 1000).toFixed(1)} s` : `${metric.percentile} ms`}
        </div>
        {distributions && distributions.length === 3 && (
          <div style={{ width: '100%', height: '8px', borderRadius: '4px', display: 'flex', overflow: 'hidden', marginTop: 'auto' }}>
            <div style={{ width: `${distributions[0].proportion * 100}%`, background: 'var(--pass)' }} title={`Good: ${Math.round(distributions[0].proportion * 100)}%`} />
            <div style={{ width: `${distributions[1].proportion * 100}%`, background: 'var(--warn)' }} title={`Needs Improvement: ${Math.round(distributions[1].proportion * 100)}%`} />
            <div style={{ width: `${distributions[2].proportion * 100}%`, background: 'var(--fail)' }} title={`Poor: ${Math.round(distributions[2].proportion * 100)}%`} />
          </div>
        )}
      </div>
    );
  };

  const MarkdownText = ({ text }: { text: string }) => {
    const parts = text.split(/(\[.*?\]\(.*?\)|`.*?`)/g);
    return (
      <>
        {parts.map((part, i) => {
          const linkMatch = part.match(/\[(.*?)\]\((.*?)\)/);
          if (linkMatch) {
            return <a key={i} href={linkMatch[2]} target="_blank" rel="noreferrer" style={{color: '#3b82f6', textDecoration: 'underline'}}>{linkMatch[1]}</a>;
          }
          const codeMatch = part.match(/`(.*?)`/);
          if (codeMatch) {
            return <code key={i} style={{background: '#f1f5f9', padding: '2px 4px', borderRadius: '4px', fontSize: '0.9em', color: '#0f172a', fontFamily: 'monospace'}}>{codeMatch[1]}</code>;
          }
          return <span key={i}>{part}</span>;
        })}
      </>
    );
  };

  const FullTreemap = ({ audits }: { audits: any[] }) => {
    const resourceAudit = audits.find(a => a.id === 'resource-summary');
    if (!resourceAudit || !resourceAudit.details || !resourceAudit.details.items) return <div style={{padding:'2rem'}}>No resource data available.</div>;

    let items = resourceAudit.details.items.map((item: any) => ({
      label: item.resourceType,
      size: item.transferSize,
    })).filter((i: any) => i.size > 0 && i.label !== 'total');

    items.sort((a: any, b: any) => b.size - a.size);
    const totalSize = items.reduce((sum: number, i: any) => sum + i.size, 0);
    const colors = ['#2563eb', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#6366f1'];

    const getRects = (itemsList: any[], x: number, y: number, width: number, height: number, total: number): any[] => {
      if (itemsList.length === 0) return [];
      if (itemsList.length === 1) return [{...itemsList[0], x, y, width, height}];
      
      let item = itemsList[0];
      let ratio = item.size / total;
      
      if (width > height) {
        let w1 = width * ratio;
        return [
          {...item, x, y, width: w1, height},
          ...getRects(itemsList.slice(1), x + w1, y, width - w1, height, total - item.size)
        ];
      } else {
        let h1 = height * ratio;
        return [
          {...item, x, y, width, height: h1},
          ...getRects(itemsList.slice(1), x, y + h1, width, height - h1, total - item.size)
        ];
      }
    };

    const rects = getRects(items, 0, 0, 1000, 600, totalSize);

    return (
      <div className="audit-group" style={{ padding: '2rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '2rem', alignItems: 'flex-start' }}>
          <div>
            <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)', marginBottom: '0.5rem', letterSpacing: '-0.02em' }}>Resource Treemap</h2>
            <div style={{ color: 'var(--text-muted)' }}>Visual representation of network payloads by content type.</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text)' }}>{(totalSize/1024).toFixed(1)} KB</div>
            <div style={{ color: 'var(--text-muted)' }}>Total Payload</div>
          </div>
        </div>
        
        <svg width="100%" height="600" viewBox="0 0 1000 600" style={{ borderRadius: '12px', overflow: 'hidden', border: '1px solid var(--border)' }}>
          {rects.map((r, i) => {
            const wPct = (r.size / totalSize) * 100;
            return (
              <g key={i} style={{ transition: 'all 0.3s' }}>
                <rect x={r.x} y={r.y} width={r.width} height={r.height} fill={colors[i % colors.length]} stroke="rgba(255,255,255,0.2)" strokeWidth="1" style={{ cursor: 'pointer' }} />
                {r.width > 80 && r.height > 40 && (
                  <text x={r.x + 10} y={r.y + 24} fill="white" fontSize="14" fontWeight="600" style={{ pointerEvents: 'none', textShadow: '0 1px 3px rgba(0,0,0,0.4)' }}>
                    {r.label}
                  </text>
                )}
                {r.width > 80 && r.height > 60 && (
                  <text x={r.x + 10} y={r.y + 44} fill="white" fontSize="12" fontWeight="400" style={{ pointerEvents: 'none', textShadow: '0 1px 3px rgba(0,0,0,0.4)' }}>
                    {(r.size/1024).toFixed(1)} KB ({wPct.toFixed(1)}%)
                  </text>
                )}
              </g>
            );
          })}
        </svg>
        
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1.5rem', marginTop: '2rem' }}>
          {rects.map((r, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <div style={{ width: '16px', height: '16px', borderRadius: '4px', background: colors[i % colors.length] }}></div>
              <span style={{ fontWeight: 600, color: 'var(--text)' }}>{r.label}</span>
              <span style={{ color: 'var(--text-muted)' }}>{(r.size/1024).toFixed(1)} KB</span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const AuditDetailsRenderer = ({ details }: { details: any }) => {
    if (!details || !details.type) return null;
    
    if (details.type === 'table' || details.type === 'opportunity') {
       if (!details.headings || !details.items || details.items.length === 0) return null;
       return (
         <div style={{ overflowX: 'auto', marginTop: '1rem', border: '1px solid var(--border)', borderRadius: '8px' }}>
           <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem', textAlign: 'left' }}>
             <thead style={{ background: '#f8fafc' }}>
               <tr>
                 {details.headings.map((h: any, i: number) => (
                   <th key={i} style={{ padding: '8px 12px', borderBottom: '1px solid var(--border)', fontWeight: 600, color: '#475569', whiteSpace: 'nowrap' }}>{h.label || h.text}</th>
                 ))}
               </tr>
             </thead>
             <tbody>
               {details.items.map((item: any, i: number) => (
                 <tr key={i} style={{ borderBottom: '1px solid #f1f5f9' }}>
                   {details.headings.map((h: any, j: number) => {
                     let val = item[h.key];
                     if (h.valueType === 'url') val = val ? <a href={val} target="_blank" rel="noreferrer" style={{color:'#3b82f6', textDecoration:'underline', wordBreak:'break-all'}}>{val}</a> : '';
                     else if (h.valueType === 'bytes') val = val ? `${Math.round(val/1024)} KB` : '';
                     else if (h.valueType === 'ms') val = val ? `${val} ms` : '';
                     else if (typeof val === 'object' && val?.type === 'node') val = val.snippet;
                     else if (typeof val === 'object' && val?.type === 'link') val = <a href={val.url} target="_blank" rel="noreferrer" style={{color:'#3b82f6'}}>{val.text}</a>;
                     return <td key={j} style={{ padding: '8px 12px', color: '#334155', maxWidth: '400px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{val}</td>;
                   })}
                 </tr>
               ))}
             </tbody>
           </table>
         </div>
       );
    }
    
    return null;
  };

  const renderAudits = (audits: any[]) => {
    if (!audits || audits.length === 0) return null;
    
    let filteredAudits = audits;
    if (metricFilter !== 'All') {
      filteredAudits = audits.filter(a => {
        const text = (a.title + ' ' + a.description).toLowerCase();
        if (metricFilter === 'LCP') return text.includes('largest contentful paint') || text.includes('lcp');
        if (metricFilter === 'CLS') return text.includes('cumulative layout shift') || text.includes('cls');
        if (metricFilter === 'INP') return text.includes('interaction to next paint') || text.includes('inp') || text.includes('interaction');
        if (metricFilter === 'FCP') return text.includes('first contentful paint') || text.includes('fcp');
        if (metricFilter === 'TBT') return text.includes('total blocking time') || text.includes('tbt') || text.includes('main-thread') || text.includes('script');
        return false;
      });
    }

    const failedAudits = filteredAudits.filter(a => a.score !== null && a.score < 0.9);
    const passedAudits = filteredAudits.filter(a => a.score !== null && a.score >= 0.9);
    const informativeAudits = filteredAudits.filter(a => a.score === null && a.id !== 'resource-summary'); // Exclude resource summary since we show it as treemap

    return (
      <>
        {failedAudits.length > 0 && (
          <div className="audit-group">
            <div style={{ padding: '1rem 1.5rem', background: '#fef2f2', borderBottom: '1px solid #fee2e2', fontWeight: 700, color: '#991b1b' }}>Opportunities & Diagnostics</div>
            {failedAudits.map((audit, idx) => {
              const isError = audit.score < 0.5;
              const cleanDesc = audit.description.replace(/\[Learn .*?\]\((.*?)\).*/, '').trim();
              const docLinkMatch = audit.description.match(/\[Learn .*?\]\((.*?)\)/);

              return (
                <div key={idx} className="audit-item">
                  <div className="audit-icon">
                    {isError ? <Icons.XCircle /> : <Icons.AlertTriangle />}
                  </div>
                  <div className="audit-content">
                    <div className="audit-header">
                      <div className="audit-title">{audit.title}</div>
                      {audit.displayValue && <div className={`badge ${isError ? 'red' : 'yellow'}`}>{audit.displayValue}</div>}
                    </div>
                    <div className="audit-desc"><MarkdownText text={cleanDesc} /></div>
                    <AuditDetailsRenderer details={audit.details} />
                    
                    {docLinkMatch && <a href={docLinkMatch[1]} target="_blank" rel="noreferrer" className="audit-link">Learn how to fix this &rarr;</a>}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {informativeAudits.length > 0 && (
          <div className="audit-group">
            <div style={{ padding: '1rem 1.5rem', background: '#f8fafc', borderBottom: '1px solid var(--border)', fontWeight: 700, color: '#334155' }}>Informative Diagnostics</div>
            {informativeAudits.map((audit, idx) => {
              const cleanDesc = audit.description.replace(/\[Learn .*?\]\((.*?)\).*/, '').trim();
              const docLinkMatch = audit.description.match(/\[Learn .*?\]\((.*?)\)/);
              
              return (
                <div key={idx} className="audit-item">
                  <div className="audit-icon" style={{ color: '#94a3b8' }}>
                    <Icons.Activity />
                  </div>
                  <div className="audit-content">
                    <div className="audit-header">
                      <div className="audit-title">{audit.title}</div>
                      {audit.displayValue && <div className="badge" style={{ background: '#f1f5f9', color: '#475569' }}>{audit.displayValue}</div>}
                    </div>
                    <div className="audit-desc"><MarkdownText text={cleanDesc} /></div>
                    <AuditDetailsRenderer details={audit.details} />
                    {docLinkMatch && <a href={docLinkMatch[1]} target="_blank" rel="noreferrer" className="fix-link" style={{color: '#64748b'}}>Learn more &rarr;</a>}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {passedAudits.length > 0 && (
          <div className="audit-group">
            <div style={{ padding: '1rem 1.5rem', background: '#f9fafb', borderBottom: '1px solid var(--border)', fontWeight: 700 }}>Passed Audits ({passedAudits.length})</div>
            {passedAudits.map((audit, idx) => (
              <div key={idx} className="audit-item" style={{ padding: '1rem 1.5rem', alignItems: 'center' }}>
                <Icons.CheckCircle />
                <div style={{ flex: 1, fontWeight: 500 }}>{audit.title}</div>
              </div>
            ))}
          </div>
        )}
      </>
    );
  };

  return (
    <div>
      <div className="bg-grid"></div>

      <header className="report-header">
        <div className="header-top">
          <div className="brand"><Icons.Activity /> Diagnostics Report</div>
          <div className="target-badge">{data.targetUrl}</div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button className="action-btn" onClick={() => window.print()}>Export PDF</button>
            <button className="action-btn primary" onClick={() => setAppState('landing')}>New Scan</button>
          </div>
        </div>
        <div className="nav-tabs">
          <div className={`tab ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => setActiveTab('overview')}>Overview</div>
          <div className={`tab ${activeTab === 'performance' ? 'active' : ''}`} onClick={() => setActiveTab('performance')}>Performance</div>
          <div className={`tab ${activeTab === 'treemap' ? 'active' : ''}`} onClick={() => setActiveTab('treemap')}>Treemap</div>
          <div className={`tab ${activeTab === 'seo' ? 'active' : ''}`} onClick={() => setActiveTab('seo')}>SEO</div>
          <div className={`tab ${activeTab === 'social' ? 'active' : ''}`} onClick={() => setActiveTab('social')}>Social & Schema</div>
        </div>
      </header>

      <main className="report-content">
        {data.psiResults.failed && (
          <div style={{ background: '#fef2f2', color: '#991b1b', padding: '1rem', borderRadius: '8px', border: '1px solid #fecaca', marginBottom: '2rem' }}>
            ⚠ {data.psiResults.errorMsg}
          </div>
        )}

        {!data.psiResults.failed && activeTab !== 'social' && activeTab !== 'treemap' && (
          <div className="device-toggle">
            <button className={`d-btn ${deviceView === 'mobile' ? 'active' : ''}`} onClick={() => setDeviceView('mobile')}><Icons.Smartphone /> Mobile</button>
            <button className={`d-btn ${deviceView === 'desktop' ? 'active' : ''}`} onClick={() => setDeviceView('desktop')}><Icons.Monitor /> Desktop</button>
          </div>
        )}

        {activeVitals && (activeTab === 'overview' || activeTab === 'performance') && (
          <div className="score-row">
            <Gauge score={activeVitals.performance.score} label="Performance" />
            <Gauge score={activeVitals.accessibility.score} label="Accessibility" />
            <Gauge score={activeVitals.bestPractices.score} label="Best Practices" />
            <Gauge score={activeVitals.seo.score} label="SEO" />
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && activeVitals && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }} className="orbital-container">
            
            {/* The Master Scores Panel */}
            <div className="glass-card" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: '100%' }}>
               <h2 style={{ fontSize: '2.5rem', fontWeight: 800, marginBottom: '4rem', color: 'white' }}>Diagnostic Balance</h2>
               <div className="score-row">
                 <Gauge score={activeVitals.performance.score} label="Performance" />
                 <Gauge score={activeVitals.accessibility.score} label="Accessibility" />
                 <Gauge score={activeVitals.bestPractices.score} label="Best Practices" />
                 <Gauge score={activeVitals.seo.score} label="SEO" />
               </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: '2rem', width: '100%' }}>
              <div className="glass-card" style={{ padding: '2rem' }}>
                <h3 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white', marginBottom: '1.5rem' }}>HTML Structure</h3>
                <ul className="data-list">
                  <li><span>Single H1 Tag</span> {data.rawHtmlAnalysis.h1s.length === 1 ? <span className="badge green">Pass</span> : <span className="badge red">Fail ({data.rawHtmlAnalysis.h1s.length})</span>}</li>
                  <li><span>Internal Links</span> <span>{data.rawHtmlAnalysis.internalLinks}</span></li>
                  <li><span>External Links</span> <span>{data.rawHtmlAnalysis.externalLinks}</span></li>
                  <li><span>Main Tag Present</span> {data.rawHtmlAnalysis.hasMain ? <span className="badge green">Yes</span> : <span className="badge red">No</span>}</li>
                </ul>
              </div>
              
              <div className="glass-card" style={{ padding: '2rem' }}>
                <h3 style={{ fontSize: '1.5rem', fontWeight: 700, color: 'white', marginBottom: '1.5rem' }}>Security Headers</h3>
                <ul className="data-list">
                  <li><span>Content Security Policy</span> {!data.technical.headers['Content-Security-Policy'].includes('Missing') ? <span className="badge green">Set</span> : <span className="badge red">Missing</span>}</li>
                  <li><span>Strict Transport</span> {!data.technical.headers['Strict-Transport-Security'].includes('Missing') ? <span className="badge green">Set</span> : <span className="badge red">Missing</span>}</li>
                  <li><span>X-Frame-Options</span> {!data.technical.headers['X-Frame-Options'].includes('Missing') ? <span className="badge green">Set</span> : <span className="badge red">Missing</span>}</li>
                  <li><span>Server Frame</span> <span>{data.technical.headers['Server'] !== 'Missing' ? data.technical.headers['Server'] : 'Hidden'}</span></li>
                </ul>
              </div>
            </div>

            {/* Visual Evidence (Screenshots) */}
            {data.screenshots && data.screenshots[deviceView] && (
               <div className="glass-card" style={{ width: '100%', padding: '0', overflow: 'hidden', background: '#000' }}>
                  <img src={data.screenshots[deviceView]} alt="Visual Preview" className="device-img" style={{ width: '100%', maxHeight: '700px', objectFit: 'cover', objectPosition: 'top', border: 'none', borderRadius: 0, boxShadow: 'none' }} />
               </div>
            )}

            <div className="section-title" style={{ marginTop: '3rem' }}>W3C HTML Validation</div>
            <div className="glass-card" style={{ marginBottom: '3rem', padding: '2rem' }}>
              {renderW3C(data.w3cData)}
            </div>
          </motion.div>
        )}

        {/* PERFORMANCE TAB */}
        {activeTab === 'performance' && activeVitals && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            {activeVitals.crux ? (
              <>
                <div className="section-title"><Icons.Zap /> Discover what your real users are experiencing</div>
                <div style={{ fontSize: '0.9rem', color: '#6b7280', marginBottom: '1.5rem' }}>Real-world field data from the Chrome User Experience Report (CrUX).</div>
                <div className="info-grid">
                  {renderCruxMetric(activeVitals.crux.LARGEST_CONTENTFUL_PAINT_MS, 'Largest Contentful Paint')}
                  {renderCruxMetric(activeVitals.crux.INTERACTION_TO_NEXT_PAINT, 'Interaction to Next Paint')}
                  {renderCruxMetric(activeVitals.crux.CUMULATIVE_LAYOUT_SHIFT_SCORE, 'Cumulative Layout Shift')}
                  {renderCruxMetric(activeVitals.crux.FIRST_CONTENTFUL_PAINT_MS, 'First Contentful Paint')}
                </div>
                
                <div className="section-title" style={{ marginTop: '3rem' }}><Icons.Monitor /> Diagnose performance issues</div>
                <div style={{ fontSize: '0.9rem', color: '#6b7280', marginBottom: '1.5rem' }}>Lab data analyzed by Lighthouse in a controlled environment.</div>
                <div className="info-grid">
                  <div className="info-card"><h3>Largest Contentful Paint</h3><div style={{ fontSize: '2rem', fontWeight: 800 }}>{activeVitals.vitals.lcp}</div></div>
                  <div className="info-card"><h3>Cumulative Layout Shift</h3><div style={{ fontSize: '2rem', fontWeight: 800 }}>{activeVitals.vitals.cls}</div></div>
                  <div className="info-card"><h3>Total Blocking Time</h3><div style={{ fontSize: '2rem', fontWeight: 800 }}>{activeVitals.vitals.tbt}</div></div>
                  <div className="info-card"><h3>Speed Index</h3><div style={{ fontSize: '2rem', fontWeight: 800 }}>{activeVitals.vitals.speedIndex}</div></div>
                </div>
              </>
            ) : (
              <>
                <div className="section-title"><Icons.Zap /> Core Web Vitals (Lab Data)</div>
                <div style={{ fontSize: '0.9rem', color: '#6b7280', marginBottom: '1.5rem' }}>Real-world CrUX data not available for this URL. Showing Lighthouse lab data.</div>
                <div className="info-grid">
                  <div className="info-card"><h3>Largest Contentful Paint</h3><div style={{ fontSize: '2rem', fontWeight: 800 }}>{activeVitals.vitals.lcp}</div></div>
                  <div className="info-card"><h3>Cumulative Layout Shift</h3><div style={{ fontSize: '2rem', fontWeight: 800 }}>{activeVitals.vitals.cls}</div></div>
                  <div className="info-card"><h3>Interaction to Next Paint</h3><div style={{ fontSize: '2rem', fontWeight: 800 }}>{activeVitals.vitals.inp}</div></div>
                  <div className="info-card"><h3>Speed Index</h3><div style={{ fontSize: '2rem', fontWeight: 800 }}>{activeVitals.vitals.speedIndex}</div></div>
                </div>
              </>
            )}

            {activeVitals.filmstrip && activeVitals.filmstrip.length > 0 && (
              <div className="audit-group" style={{ padding: '1.5rem', marginBottom: '3rem' }}>
                <div style={{ fontSize: '1.1rem', fontWeight: 700, marginBottom: '1rem' }}>Loading Filmstrip</div>
                <div style={{ display: 'flex', gap: '10px', overflowX: 'auto', paddingBottom: '10px' }} className="no-scrollbar">
                  {activeVitals.filmstrip.map((frame: any, idx: number) => (
                    <div key={idx} style={{ flexShrink: 0, textAlign: 'center' }}>
                      <img src={frame.data} alt={`Frame ${idx}`} style={{ height: '120px', border: '1px solid var(--border)', borderRadius: '4px', objectFit: 'contain', background: '#fff' }} />
                      <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '4px' }}>{frame.timing}ms</div>
                    </div>
                  ))}
                </div>
              </div>
            )}
            
            <div className="section-title">Diagnostics</div>
            <div style={{ display: 'flex', gap: '8px', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
               <span style={{ fontSize: '0.9rem', color: '#64748b', alignSelf: 'center', marginRight: '8px' }}>Show audits relevant to:</span>
               {['All', 'FCP', 'LCP', 'TBT', 'CLS', 'INP'].map(metric => (
                 <button 
                   key={metric}
                   onClick={() => setMetricFilter(metric)}
                   style={{ 
                     padding: '4px 12px', 
                     borderRadius: '99px', 
                     border: `1px solid ${metricFilter === metric ? '#3b82f6' : '#e2e8f0'}`,
                     background: metricFilter === metric ? '#eff6ff' : 'white',
                     color: metricFilter === metric ? '#1d4ed8' : '#475569',
                     fontSize: '0.85rem',
                     fontWeight: 600,
                     cursor: 'pointer',
                     transition: 'all 0.2s'
                   }}
                 >
                   {metric}
                 </button>
               ))}
            </div>
            
            {renderAudits(activeVitals.performance.audits)}
          </motion.div>
        )}

        {/* TREEMAP TAB */}
        {activeTab === 'treemap' && activeVitals && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
             <FullTreemap audits={activeVitals.performance.audits} />
          </motion.div>
        )}

        {/* SEO TAB */}
        {activeTab === 'seo' && activeVitals && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <div className="section-title"><Icons.Globe /> SEO & Discoverability</div>
            {renderAudits(activeVitals.seo.audits)}
            
            <div className="section-title" style={{ marginTop: '3rem' }}>Accessibility</div>
            {renderAudits(activeVitals.accessibility.audits)}
          </motion.div>
        )}

        {/* SOCIAL TAB */}
        {activeTab === 'social' && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
            <div className="info-grid" style={{ gridTemplateColumns: '1fr 1fr', gap: '4rem', marginBottom: '4rem' }}>
              
              {/* GOOGLE MOBILE SIMULATOR */}
              <div>
                <div className="section-title">Mobile SERP Simulator</div>
                <div className="no-scrollbar" style={{ width: '375px', height: '812px', border: '12px solid #111827', borderRadius: '40px', overflowY: 'auto', background: '#fff', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.25)', margin: '0 auto', position: 'relative' }}>
                  
                  {/* Dynamic Island / Notch */}
                  <div style={{ position: 'absolute', top: 0, left: '50%', transform: 'translateX(-50%)', width: '120px', height: '30px', background: '#111827', borderBottomLeftRadius: '16px', borderBottomRightRadius: '16px', zIndex: 100 }}></div>
                  
                  {/* iOS Status Bar */}
                  <div style={{ padding: '12px 24px 8px 24px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '14px', fontWeight: 700, color: '#000', position: 'sticky', top: 0, background: 'white', zIndex: 50 }}>
                    <div style={{marginLeft: '10px'}}>9:41</div>
                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21L15.6 16.2C14.6 15.4 13.4 15 12 15C10.6 15 9.4 15.4 8.4 16.2L12 21ZM12 3C7.95 3 4.21 4.5 1.2 7.1L3.6 10.3C5.9 8.2 8.8 7 12 7C15.2 7 18.1 8.2 20.4 10.3L22.8 7.1C19.79 4.5 16.05 3 12 3Z"/></svg>
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor"><path d="M15.67 4H14V2h-4v2H8.33C7.6 4 7 4.6 7 5.33v15.33C7 21.4 7.6 22 8.33 22h7.33c.74 0 1.34-.6 1.34-1.33V5.33C17 4.6 16.4 4 15.67 4z"/></svg>
                    </div>
                  </div>

                  {/* Google Header & Search Bar */}
                  <div style={{ padding: '0 16px 12px 16px', borderBottom: '1px solid #ebebeb', position: 'sticky', top: '34px', background: 'white', zIndex: 50 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', marginTop: '16px' }}>
                      <svg width="24" height="24" viewBox="0 0 24 24"><path fill="#70757a" d="M3 18h18v-2H3v2zm0-5h18v-2H3v2zm0-7v2h18V6H3z"/></svg>
                      <div style={{ fontSize: '24px', fontWeight: 800, letterSpacing: '-1px' }}><span style={{color:'#4285F4'}}>G</span><span style={{color:'#EA4335'}}>o</span><span style={{color:'#FBBC05'}}>o</span><span style={{color:'#4285F4'}}>g</span><span style={{color:'#34A853'}}>l</span><span style={{color:'#EA4335'}}>e</span></div>
                      <div style={{ width: '32px', height: '32px', background: '#3b82f6', borderRadius: '50%', color: 'white', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold' }}>U</div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', background: '#fff', border: '1px solid #dfe1e5', borderRadius: '99px', padding: '10px 16px', boxShadow: '0 1px 6px rgba(32,33,36,.28)' }}>
                      <svg width="20" height="20" viewBox="0 0 24 24"><path fill="#9aa0a6" d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/></svg>
                      <div style={{ flex: 1, fontSize: '16px', color: '#202124' }}>{data.social.ogTitle ? data.social.ogTitle.split(' ').slice(0, 3).join(' ').replace(/[^a-zA-Z0-9 ]/g, '') : "relevant search query"}</div>
                      <svg width="20" height="20" viewBox="0 0 24 24"><path fill="#4285f4" d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z"/><path fill="#34a853" d="M11 18.92h2V22h-2z"/><path fill="#fbbc04" d="M7 11H5c0 1.93.78 3.68 2.05 4.95l1.41-1.41C7.56 13.63 7 12.38 7 11z"/><path fill="#ea4335" d="M16.95 15.95c-1.27 1.27-3.02 2.05-4.95 2.05v-2c1.38 0 2.63-.56 3.54-1.47l1.41 1.42z"/></svg>
                    </div>
                  </div>
                  
                  <div>
                    {/* Target Result (Now at the TOP) */}
                    <div className="g-mobile-result">
                      <div className="g-m-site">
                        <div className="g-m-icon" style={{ background: '#e0e7ff', color: '#3b82f6', overflow: 'hidden' }}>
                          <img src={`https://s2.googleusercontent.com/s2/favicons?domain=${new URL(data.targetUrl).hostname}&sz=64`} alt="Favicon" style={{width: '100%', height: '100%', objectFit: 'cover'}} />
                        </div>
                        <div className="g-m-url" style={{ color: '#202124' }}>{data.targetUrl}</div>
                      </div>
                      <div className="g-m-title" style={{ color: '#1a0dab' }}>{data.social.ogTitle || "Missing Title Tag"}</div>
                      <div className="g-m-desc">{data.social.ogDescription || "No meta description found. Google will generate a random snippet from your page text here."}</div>
                      
                      {/* FAQ Injection */}
                      {data.jsonLdObjects.some((s: any) => s['@type'] === 'FAQPage') && (
                        <div style={{ marginTop: '1rem', borderTop: '1px solid #dfe1e5', paddingTop: '1rem' }}>
                          <div style={{ fontSize: '14px', color: '#70757a', marginBottom: '8px' }}>People also ask</div>
                          {data.jsonLdObjects.find((s: any) => s['@type'] === 'FAQPage')?.mainEntity?.slice(0, 2).map((faq: any, i: number) => (
                            <details key={i} style={{ borderBottom: '1px solid #dfe1e5', padding: '10px 0' }}>
                              <summary style={{ display: 'flex', justifyContent: 'space-between', fontSize: '16px', color: '#202124', cursor: 'pointer' }}>
                                {faq.name}
                                <svg focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" style={{ width: '24px', height: '24px', fill: '#70757a' }}><path d="M7.41 8.59L12 13.17l4.59-4.58L18 10l-6 6-6-6 1.41-1.41z"></path></svg>
                              </summary>
                              <div style={{ fontSize: '14px', color: '#4d5156', marginTop: '8px', lineHeight: 1.5 }} dangerouslySetInnerHTML={{ __html: faq.acceptedAnswer?.text || '' }}></div>
                            </details>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Nitish Result */}
                    <div className="g-mobile-result">
                      <div className="g-m-site">
                        <div className="g-m-icon">N</div>
                        <div className="g-m-url">https://www.nitish.pro <span className="g-m-bread">› portfolio</span></div>
                      </div>
                      <div className="g-m-title" style={{ color: '#1a0dab' }}>Nitish Kumar - Enterprise Web Architect</div>
                      <div className="g-m-desc">Explore the portfolio of Nitish Kumar. Specialized in building enterprise SaaS applications, advanced technical SEO diagnostics, and UI/UX design.</div>
                    </div>

                    {/* Wiki Result */}
                    <div className="g-mobile-result">
                      <div className="g-m-site">
                        <div className="g-m-icon" style={{ background: '#f3f4f6', color: '#000' }}>W</div>
                        <div className="g-m-url">https://en.wikipedia.org <span className="g-m-bread">› wiki</span></div>
                      </div>
                      <div className="g-m-title" style={{ color: '#1a0dab' }}>Web Performance - Wikipedia</div>
                      <div className="g-m-desc">Web performance refers to the speed in which web pages are downloaded and displayed on the user's web browser...</div>
                    </div>
                  </div>
                </div>
              </div>

              {/* OG & SCHEMAS */}
              <div style={{ gridColumn: '1 / -1' }}>
                <div className="section-title">OpenGraph Device Previews</div>
                
                {/* Responsive Flex Container for Separate Mobile Devices */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '32px', justifyContent: 'center', marginBottom: '4rem' }}>
                  
                  {/* Google Discover Simulator */}
                  <PhoneMockup title="Google Discover">
                    <div style={{ background: 'white', marginTop: '20px' }}>
                      <div style={{ padding: '0 16px 16px 16px' }}>
                        {data.social.ogImage ? <img src={data.social.ogImage} alt="Discover" style={{ width: '100%', height: '160px', objectFit: 'cover', borderRadius: '12px', marginBottom: '12px' }} /> : <div style={{width: '100%', height: '160px', background: '#e5e7eb', borderRadius: '12px', marginBottom: '12px'}}></div>}
                        <div style={{ fontSize: '18px', fontWeight: 500, color: '#202124', lineHeight: 1.3, marginBottom: '12px', fontFamily: '"Google Sans", Roboto, sans-serif' }}>{data.social.ogTitle || "Missing Title"}</div>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <img src={`https://s2.googleusercontent.com/s2/favicons?domain=${new URL(data.targetUrl).hostname}&sz=32`} style={{ width: '16px', height: '16px', borderRadius: '50%' }} alt="favicon" />
                            <div style={{ fontSize: '12px', color: '#5f6368', fontWeight: 500 }}>{data.targetUrl.replace(/^https?:\/\//, '').split('/')[0]}</div>
                          </div>
                          <div style={{ display: 'flex', gap: '12px', color: '#5f6368' }}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34-3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92c0-1.61-1.31-2.92-2.92-2.92z"/></svg>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>
                          </div>
                        </div>
                      </div>
                      <div style={{ height: '8px', background: '#f1f3f4', width: '100%' }}></div>
                    </div>
                  </PhoneMockup>

                  {/* Facebook / LinkedIn / Slack Style */}
                  <PhoneMockup title="Facebook Mobile">
                    <div style={{ background: 'white', width: '100%', marginTop: '20px', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', padding: '12px 16px' }}>
                        <div style={{ width: '36px', height: '36px', borderRadius: '50%', background: '#e4e6eb' }}></div>
                        <div>
                          <div style={{ fontSize: '14px', fontWeight: 600, color: '#050505' }}>John Doe</div>
                          <div style={{ fontSize: '12px', color: '#65676b' }}>2 hrs • <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style={{ verticalAlign: 'middle' }}><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/></svg></div>
                        </div>
                      </div>
                      <div style={{ padding: '0 16px 8px 16px', fontSize: '14px', color: '#050505' }}>Check out this awesome website!</div>
                      
                      <div style={{ borderTop: '1px solid #ced0d4', borderBottom: '1px solid #ced0d4', background: '#f0f2f5' }}>
                        {data.social.ogImage ? <img src={data.social.ogImage} style={{ width: '100%', height: '150px', objectFit: 'cover', display: 'block' }} /> : <div style={{width:'100%', height:'150px', background:'#e4e6eb'}}></div>}
                        <div style={{ padding: '10px 12px' }}>
                          <div style={{ fontSize: '12px', color: '#65676b', textTransform: 'uppercase', marginBottom: '2px', letterSpacing: '0.5px' }}>{data.targetUrl.replace(/^https?:\/\//, '').split('/')[0]}</div>
                          <div style={{ fontSize: '15px', fontWeight: 600, color: '#050505', marginBottom: '2px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{data.social.ogTitle || "Missing Title"}</div>
                          <div style={{ fontSize: '14px', color: '#65676b', display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{data.social.ogDescription || "Missing Description"}</div>
                        </div>
                      </div>
                      
                      <div style={{ padding: '10px 16px', display: 'flex', justifyContent: 'space-between', color: '#65676b', fontSize: '14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>👍 12</div>
                        <div>2 Comments</div>
                      </div>
                    </div>
                  </PhoneMockup>

                  {/* iMessage Style */}
                  <PhoneMockup title="iMessage">
                    <div style={{ display: 'flex', flexDirection: 'column', width: '100%', marginTop: '60px' }}>
                      <div style={{ alignSelf: 'center', fontSize: '11px', color: '#8e8e93', marginBottom: '16px', fontWeight: 500 }}>Today 9:41 AM</div>
                      
                      <div style={{ alignSelf: 'flex-end', maxWidth: '85%', background: '#007aff', borderRadius: '18px', borderBottomRightRadius: '4px', padding: '6px', position: 'relative' }}>
                        <svg width="18" height="14" viewBox="0 0 18 14" style={{ position: 'absolute', bottom: 0, right: '-6px', fill: '#007aff' }}><path d="M18 14H0V0C0 0 4 10 18 14Z"/></svg>
                        
                        <div style={{ background: '#f2f2f7', borderRadius: '14px', overflow: 'hidden' }}>
                          {data.social.ogImage ? <img src={data.social.ogImage} style={{ width: '100%', height: '120px', objectFit: 'cover', display: 'block' }} /> : <div style={{width:'100%', height:'120px', background:'#e5e5ea'}}></div>}
                          <div style={{ padding: '8px 12px' }}>
                            <div style={{ fontSize: '13px', fontWeight: 600, color: '#000', marginBottom: '2px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: 1.2 }}>{data.social.ogTitle || "Missing Title"}</div>
                            <div style={{ fontSize: '11px', color: '#8e8e93', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', lineHeight: 1.2 }}>{data.social.ogDescription || "Missing Description"}</div>
                          </div>
                          <div style={{ padding: '6px 12px', background: '#e5e5ea', fontSize: '10px', color: '#8e8e93', display: 'flex', alignItems: 'center', gap: '4px', textTransform: 'lowercase' }}>
                            <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.5 14.5L11 13l-4-9 5.5 3.5 4 9zM12 11c-.55 0-1 .45-1 1s.45 1 1 1 1-.45 1-1-.45-1-1-1z"/></svg>
                            {data.targetUrl.replace(/^https?:\/\//, '').split('/')[0]}
                          </div>
                        </div>
                      </div>
                    </div>
                  </PhoneMockup>

                </div>
              </div>
            </div>

            <div className="section-title">Structured Data Validator (Google Format)</div>
            {data.jsonLdScripts && data.jsonLdScripts.length > 0 ? (
              <div style={{ maxWidth: '1200px' }}>
                {data.jsonLdScripts.map((script: any, idx: number) => (
                  <SchemaValidator key={idx} script={script} />
                ))}
              </div>
            ) : data.jsonLdObjects && data.jsonLdObjects.length > 0 ? (
              <div style={{ maxWidth: '1200px' }}>
                {data.jsonLdObjects.map((schema: any, idx: number) => (
                  <SchemaValidator key={idx} script={{ raw: JSON.stringify(schema, null, 2), parsed: [schema] }} />
                ))}
              </div>
            ) : (
              <p style={{ color: 'var(--fail)' }}>No structured data found on this page.</p>
            )}
          </motion.div>
        )}

      </main>
    </div>
  );
}
