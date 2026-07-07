import { useState, useEffect, startTransition } from 'react';
import './App.css';
import coffeeHeroImg from './assets/coffee_hero.png';
import BeanCard from './components/BeanCard';
import QuoteCalculator from './components/QuoteCalculator';
import SampleModal from './components/SampleModal';
import PrivacyPolicy from './components/PrivacyPolicy';
import CookiesPolicy from './components/CookiesPolicy';
import TermsAndConditions from './components/TermsAndConditions';

// Published Google Sheets CSV export URL (Option 2)
// To connect your Google Sheet:
// 1. In Google Sheets, go to File > Share > Publish to web.
// 2. Select your coffee sheet tab and select "Comma-separated values (.csv)" format.
// 3. Publish and paste the generated URL between the quotes below.
// 4. Leaving this empty or invalid will automatically fall back to the local '/data/beans.json' data.
const GOOGLE_SHEETS_CSV_URL = "https://docs.google.com/spreadsheets/d/e/2PACX-1vQ2OjUzEC43muLEQ_y0QKsftuFGRcjhef2S4N4WSwUjB8_u01HoTRlyqRWPoL0-X_00WMSowisfOSIW/pub?output=csv";

// Helper to parse CSV text, handling quotes, double-quotes and commas correctly
function parseCSV(csvText) {
  const lines = [];
  let row = [""];
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i++) {
    const c = csvText[i];
    const next = csvText[i + 1];

    if (c === '"') {
      if (inQuotes && next === '"') {
        row[row.length - 1] += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (c === ',' && !inQuotes) {
      row.push("");
    } else if ((c === '\r' || c === '\n') && !inQuotes) {
      if (c === '\r' && next === '\n') {
        i++;
      }
      lines.push(row);
      row = [""];
    } else {
      row[row.length - 1] += c;
    }
  }
  if (row.length > 1 || row[0] !== "") {
    lines.push(row);
  }
  return lines;
}

// Convert CSV rows to structured bean objects
function csvToBeans(csvText) {
  const rows = parseCSV(csvText);
  if (rows.length < 2) return [];

  const headers = rows[0].map(h => h.trim().toLowerCase());
  const beans = [];

  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.length === 0 || (row.length === 1 && row[0] === "")) continue;

    const bean = {};
    headers.forEach((header, index) => {
      let val = row[index]?.trim() || "";
      const isNumeric = ['score', 'basepricekg', 'price', 'fob price', 'price/kg'].includes(header);

      if (isNumeric) {
        const cleanVal = val.replace(/[$,]/g, '').trim();
        const parsed = parseFloat(cleanVal);
        const finalVal = isNaN(parsed) ? 0 : parsed;
        const targetKey = (header === 'score') ? 'score' : 'basePriceKg';
        bean[targetKey] = finalVal;
      } else if (header === 'notes') {
        bean[header] = val ? val.split(',').map(n => n.trim()) : [];
      } else {
        const keyMap = {
          'id': 'id',
          'name': 'name',
          'origin': 'origin',
          'altitude': 'altitude',
          'process': 'process',
          'type': 'type',
          'score': 'score',
          'notes': 'notes',
          'variety': 'variety',
          'harvest': 'harvest',
          'basepricekg': 'basePriceKg',
          'price': 'basePriceKg',
          'fob price': 'basePriceKg',
          'price/kg': 'basePriceKg',
          'gradecode': 'gradeCode',
          'grade': 'gradeCode',
          'sieve': 'sieve',
          'referstext': 'refersText',
          'description': 'description',
          'availability': 'availability',
          'available': 'availability',
          'status': 'availability',
          'stock': 'availability',
          'tag': 'tag',
          'tags': 'tag'
        };
        const mappedKey = keyMap[header] || header;
        bean[mappedKey] = val;
      }
    });

    if (bean.id && bean.name) {
      beans.push(bean);
    }
  }
  return beans;
}

// Automatically convert Google Sheets sharing/published webpage links to direct CSV exports
function getCSVUrl(url) {
  if (!url) return "";
  try {
    const parsed = new URL(url.trim());
    const gid = parsed.searchParams.get("gid");

    // Normalize pathname by removing trailing slash if present
    let path = parsed.pathname;
    if (path.endsWith("/")) {
      path = path.slice(0, -1);
    }

    // Check for published spreadsheet webpage formats (contains /pubhtml)
    if (path.endsWith("/pubhtml")) {
      parsed.pathname = path.slice(0, -8) + "/pub";
      parsed.searchParams.set("output", "csv");
      if (gid) {
        parsed.searchParams.set("gid", gid);
      }
      return parsed.toString();
    }

    // Check if it is a published document without pubhtml (ends with /pub)
    if (path.endsWith("/pub")) {
      parsed.searchParams.set("output", "csv");
      if (gid) {
        parsed.searchParams.set("gid", gid);
      }
      return parsed.toString();
    }

    // Check for editing or direct sheet view link formats (contains /edit)
    if (path.includes("/edit")) {
      let finalGid = gid;
      if (!finalGid && parsed.hash) {
        const hashMatch = parsed.hash.match(/gid=(\d+)/);
        if (hashMatch) {
          finalGid = hashMatch[1];
        }
      }

      const editIndex = path.indexOf("/edit");
      parsed.pathname = path.substring(0, editIndex) + "/export";
      parsed.searchParams.set("format", "csv");
      if (finalGid) {
        parsed.searchParams.set("gid", finalGid);
      }
      parsed.hash = ""; // Clear hash to clean up the URL
      return parsed.toString();
    }

    // If it's a generic spreadsheet link ending in /preview
    if (path.endsWith("/preview")) {
      parsed.pathname = path.slice(0, -8) + "/export";
      parsed.searchParams.set("format", "csv");
      if (gid) {
        parsed.searchParams.set("gid", gid);
      }
      return parsed.toString();
    }

    // If it is a generic Google Sheets URL but pathname doesn't end with above
    if (parsed.hostname === "docs.google.com" && parsed.pathname.includes("/spreadsheets/")) {
      if (parsed.pathname.includes("/pub")) {
        parsed.searchParams.set("output", "csv");
      } else {
        parsed.searchParams.set("format", "csv");
      }
      return parsed.toString();
    }

    return url.trim();
  } catch (e) {
    console.error("Error parsing spreadsheet URL with URL API, falling back to regex/string match:", e);
    const trimmed = url.trim();
    if (trimmed.includes("/pubhtml")) {
      const urlPart = trimmed.split("/pubhtml")[0] + "/pub?output=csv";
      const match = trimmed.match(/[?&]gid=(\d+)/);
      return match ? `${urlPart}&gid=${match[1]}` : urlPart;
    }
    if (trimmed.includes("/edit")) {
      const urlPart = trimmed.split("/edit")[0] + "/export?format=csv";
      const match = trimmed.match(/[?&#]gid=(\d+)/);
      return match ? `${urlPart}&gid=${match[1]}` : urlPart;
    }
    return trimmed;
  }
}

function App() {
  const [beans, setBeans] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedBeanIds, setSelectedBeanIds] = useState([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalInitialBeanId, setModalInitialBeanId] = useState('');
  const [modalInitialQty, setModalInitialQty] = useState(0);
  const [offerEmail, setOfferEmail] = useState('');

  // Three-panel catalogue state
  const [catGroup, setCatGroup] = useState('All'); // selected type tag
  const [selectedDetailBeanId, setSelectedDetailBeanId] = useState(null); // popped-out details modal variety ID
  const [catSearchInput, setCatSearchInput] = useState('');
  const [catSearchQuery, setCatSearchQuery] = useState('');

  // Timeline active step
  const [activeStep, setActiveStep] = useState(0);

  // Mobile menu state
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Light/Dark Theme state (Defaults to Light Mode)
  const [isDarkMode, setIsDarkMode] = useState(false);

  // Initial loading screen state (3 seconds duration)
  const [isInitialLoading, setIsInitialLoading] = useState(true);

  // Simple SPA routing path
  const [currentPath, setCurrentPath] = useState(window.location.pathname);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = (path) => {
    window.history.pushState({}, '', path);
    setCurrentPath(path);
    window.scrollTo(0, 0);
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitialLoading(false);
    }, 3000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!GOOGLE_SHEETS_CSV_URL) {
      startTransition(() => {
        setError("No dynamic catalog Google Sheet URL is configured.");
        setIsLoading(false);
      });
      return;
    }

    const targetUrl = getCSVUrl(GOOGLE_SHEETS_CSV_URL);
    const cacheBuster = targetUrl.includes('?') ? `&t=${Date.now()}` : `?t=${Date.now()}`;
    fetch(targetUrl + cacheBuster, {
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      }
    })
      .then(res => {
        if (!res.ok) throw new Error(`Fetch failed: ${res.statusText}`);
        return res.text();
      })
      .then(text => {
        const parsedData = csvToBeans(text);
        if (parsedData.length === 0) {
          throw new Error("The coffee catalog data parsed is empty.");
        }

        // Deduplicate rows by ID to prevent repeating items in the catalog
        const uniqueBeans = [];
        const seenIds = new Set();
        parsedData.forEach(bean => {
          if (bean.id && !seenIds.has(bean.id)) {
            seenIds.add(bean.id);
            uniqueBeans.push(bean);
          }
        });

        setBeans(uniqueBeans);
        setIsLoading(false);
      })
      .catch(err => {
        console.error("Error loading coffee beans catalog from Google Sheets:", err);
        setError("We are currently experiencing connection issues loading our live green coffee catalog.");
        setIsLoading(false);
      });
  }, []);

  // Persist selected samples (cart) to localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('sampleCart');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) startTransition(() => setSelectedBeanIds(parsed));
      }
    } catch {
      // ignore parse errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('sampleCart', JSON.stringify(selectedBeanIds));
    } catch {
      // ignore storage errors
    }
  }, [selectedBeanIds]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark-theme');
    } else {
      document.documentElement.classList.remove('dark-theme');
    }
  }, [isDarkMode]);

  const handleToggleSelectBean = (beanId) => {
    setSelectedBeanIds(prev =>
      prev.includes(beanId)
        ? prev.filter(id => id !== beanId)
        : [...prev, beanId]
    );
  };

  const handleOpenSampleModal = (initialBeanId = '', qty = 0) => {
    setModalInitialBeanId(initialBeanId);
    setModalInitialQty(qty);
    setIsModalOpen(true);
  };

  const handleOfferSubmit = async (e) => {
    e.preventDefault();
    if (!offerEmail) {
      alert('Please enter a business email address before joining the offer list.');
      return;
    }

    const form = e.target;
    try {
      await fetch('/', {
        method: 'POST',
        body: new FormData(form),
      });
      alert('Thank you for subscribing to Triventa Exports harvest list.');
      setOfferEmail('');
    } catch (err) {
      console.error('Offer list submission failed:', err);
      alert('There was an issue submitting your request. Please try again or email info@triventaexports.com.');
    }
  };

  const handleClearSelection = () => {
    setSelectedBeanIds([]);
  };

  // Three-panel catalogue helpers
  const TYPE_GROUPS = [
    { key: 'All',               label: 'All',               desc: 'All available coffee grades' },
    { key: 'Arabica',          label: 'Arabica',           desc: 'Washed & natural Arabica grades' },
    { key: 'Robusta',          label: 'Robusta',           desc: 'Parchment & cherry Robusta grades' },
    { key: 'Speciality Blends', label: 'Speciality Blends', desc: 'Curated multi-origin blends' },
  ];

  function beanMatchesGroup(bean, group) {
    if (group === 'All') return true;

    // 1. Explicit tag check (from the Tag/Tags column in spreadsheet)
    if (bean.tag) {
      const normalizedTag = bean.tag.trim().toLowerCase();
      const normalizedGroup = group.toLowerCase();
      if (normalizedTag === normalizedGroup) return true;
      if (normalizedGroup === 'speciality blends' && (normalizedTag.includes('blend') || normalizedTag.includes('speciality') || normalizedTag.includes('specialty'))) {
        return true;
      }
      return false; // Strict match if column is populated
    }

    // 2. Fallback heuristic matching for backward compatibility
    const fields = [bean.name, bean.type, bean.process].map(f => (f || '').toLowerCase());
    if (group === 'Arabica') return fields.some(f => f.includes('arabica'));
    if (group === 'Robusta') return fields.some(f => f.includes('robusta'));
    if (group === 'Speciality Blends') return fields.some(f => f.includes('blend') || f.includes('speciality') || f.includes('specialty'));
    return true;
  }

  const filteredGroupBeans = beans.filter(bean => {
    // 1. Tag group filter
    if (!beanMatchesGroup(bean, catGroup)) return false;
    
    // 2. Global search query
    if (catSearchQuery) {
      const q = catSearchQuery.toLowerCase();
      return (bean.name || '').toLowerCase().includes(q) ||
             (bean.origin || '').toLowerCase().includes(q) ||
             (bean.gradeCode || '').toLowerCase().includes(q) ||
             (bean.description || '').toLowerCase().includes(q);
    }
    return true;
  });

  const timelineSteps = [
    {
      title: "Local Coffee Board Sourcing",
      subtitle: "Phase 1: Auction & Board Sourcing",
      desc: "We secure our high-grade green coffee lots directly through the local coffee boards in Chikkamagaluru, validating authentic plantation origins and supporting transparent pricing structures for growers."
    },
    {
      title: "Grading & Density Selection",
      subtitle: "Phase 2: Screen Sizes & Sorting",
      desc: "Unroasted green coffee is sorted by screen sizes (Screens 15 to 19+) and density-separated to achieve clean, high-grade allocations (Plantation AA, Parchment AB, Mysore Nuggets, Kaapi Royale)."
    },
    {
      title: "Moisture & Quality Inspection",
      subtitle: "Phase 3: Moisture Monitoring",
      desc: "Raw green beans are strictly tested to maintain a stable 10-12% moisture level, preventing mold, preserving organic acids, and securing stable flavor profiles during transport."
    },
    {
      title: "Climate-Preserved Export",
      subtitle: "Phase 4: Global Shipping from Mangalore Port",
      desc: "Green coffee is packed in protective GrainPro barrier liners to prevent humidity damage, loaded into containers, and exported globally via the Port of Mangalore."
    }
  ];

  if (isInitialLoading) {
    return (
      <div className="initial-loader-screen">
        <div className="initial-loader-content">
          <span className="loader-logo-image" aria-label="Triventa Exports Logo" role="img" />
          <div className="loader-progress-container">
            <div className="loader-progress-bar"></div>
          </div>
        </div>
      </div>
    );
  }

  if (currentPath === '/privacy') {
    return <PrivacyPolicy onNavigate={navigateTo} />;
  }

  if (currentPath === '/cookies') {
    return <CookiesPolicy onNavigate={navigateTo} />;
  }

  if (currentPath === '/terms') {
    return <TermsAndConditions onNavigate={navigateTo} />;
  }

  return (
    <>
      <div className="page-shell">
        {/* Header & Navigation */}
        <header className="site-header">
          <div className="header-container">
            <a href="/" className="logo-container logo-link">
              <span
                className="logo-image"
                aria-label="Triventa Exports Logo"
                role="img"
              />
              <span className="logo-text">TRIVENTA EXPORTS</span>
            </a>
            <nav className="site-nav">
              <a href="#origins">Green Varieties</a>
              <a href="#guide">Grades Guide</a>
              <a href="#process">Sourcing Journey</a>
              <a href="#certifications">Certifications</a>
              <a href="#calculator">FOB Calculator</a>
            </nav>
            <div className="header-actions">
              {/* Theme Switcher Button */}
              <button
                type="button"
                className="theme-toggle-btn"
                onClick={() => setIsDarkMode(!isDarkMode)}
                aria-label="Toggle light and dark themes"
              >
                {isDarkMode ? '☀️ Light' : '🌙 Dark'}
              </button>
              <button
                type="button"
                className="nav-cta-btn"
                onClick={() => handleOpenSampleModal()}
              >
                Request Samples
              </button>
              <button
                type="button"
                className={`mobile-menu-toggle ${isMobileMenuOpen ? 'open' : ''}`}
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-label="Toggle mobile menu"
              >
                <span className="hamburger-bar"></span>
                <span className="hamburger-bar"></span>
                <span className="hamburger-bar"></span>
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Navigation Drawer */}
        <div className={`mobile-nav-drawer ${isMobileMenuOpen ? 'open' : ''}`}>
          <button
            type="button"
            className="mobile-close-btn"
            onClick={() => setIsMobileMenuOpen(false)}
            aria-label="Close mobile navigation"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
          <nav className="mobile-nav-links">
            <a href="#origins" onClick={() => setIsMobileMenuOpen(false)}>Green Varieties</a>
            <a href="#guide" onClick={() => setIsMobileMenuOpen(false)}>Grades Guide</a>
            <a href="#process" onClick={() => setIsMobileMenuOpen(false)}>Sourcing Journey</a>
            <a href="#certifications" onClick={() => setIsMobileMenuOpen(false)}>Certifications</a>
            <a href="#calculator" onClick={() => setIsMobileMenuOpen(false)}>FOB Calculator</a>

            <button
              type="button"
              className="mobile-theme-toggle-btn"
              onClick={() => setIsDarkMode(!isDarkMode)}
            >
              Switch to {isDarkMode ? 'Light Mode' : 'Dark Mode'}
            </button>

            <button
              type="button"
              className="mobile-cta-btn"
              onClick={() => {
                setIsMobileMenuOpen(false);
                handleOpenSampleModal();
              }}
            >
              Request Samples
            </button>
          </nav>
        </div>

        {/* Hero Section */}
        <section className="hero-section">
          <div className="hero-container">
            <div className="hero-content animate-fade-in">
              <span className="hero-badge">Coffee Exporters from KARNATAKA.</span>
              <p className="hero-slogan"></p>
              <h1 className="hero-title">
                Your Gateway to Global Markets
              </h1>
              <p className="hero-description">
                Triventa Exports supplies unroasted green coffee beans sourced through the local coffee boards in Karnataka, India. We deal exclusively in raw green Arabica and Robusta grades for global roasters.
              </p>
              <div className="hero-actions-container">
                <a href="#origins" className="primary-btn">
                  Explore Green Grades
                </a>
                <a href="#calculator" className="secondary-btn">
                  FOB Price Calculator
                </a>
                <a href="https://wa.me/919148025018" target="_blank" rel="noopener noreferrer" className="hero-whatsapp-btn">
                  WhatsApp Trade Desk
                </a>
              </div>
              <div className="hero-stats">
              </div>
            </div>
            <div className="hero-media animate-fade-in">
              <div className="media-wrapper">
                <img
                  src={coffeeHeroImg}
                  className="hero-image-main"
                  alt="Premium raw green coffee beans and specialty unroasted coffee beans arranged minimally on a ceramic plate"
                />
                <div className="media-overlay-tag">
                  <span className="crop-status">● GREEN COFFEE ONLY</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Info Pillars / Trust Indicators */}
        <section className="pillars-section">
          <div className="pillars-container">
            <div className="section-header text-center">
              <h2 className="section-title">Specialized Green Coffee Exports</h2>
              <p className="section-subtitle">We secure raw green coffee through local coffee boards and ship container loads directly to international roasteries.</p>
            </div>
            <div className="pillars-grid">
              <div className="pillar-card">
                <div className="pillar-icon">🏛️</div>
                <h3 className="pillar-title">Coffee Board Sourced</h3>
                <p className="pillar-description">
                  Our coffee lots are purchased directly from local coffee boards in Karnataka, guaranteeing authenticity, legal grading, and absolute lot traceability.
                </p>
              </div>
              <div className="pillar-card">
                <div className="pillar-icon">🌱</div>
                <h3 className="pillar-title">100% Unroasted Green</h3>
                <p className="pillar-description">
                  We specialize strictly in raw green beans. By maintaining control over milling, moisture (10-12%), and bagging, we protect flavor potentials.
                </p>
              </div>
              <div className="pillar-card">
                <div className="pillar-icon">🚢</div>
                <h3 className="pillar-title">Direct Mangalore Shipping</h3>
                <p className="pillar-description">
                  Our offices manage bagging in GrainPro liners, customs clearance at the Port of Mangalore, and freight delivery globally.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Origins Showcase */}
        <section id="origins" className="showcase-section">
          <div className="showcase-container">
            <div className="section-header">
              <h2 className="section-title">Wholesale Green Coffee Catalog</h2>
              <p className="section-subtitle">Select a coffee type, then browse varieties and view full details.</p>
            </div>

            {/* Tab + Card Grid Catalogue */}
            {isLoading ? (
              <div className="ccat-loading">
                <div className="ccat-tags-skeleton">
                  {[1,2,3,4].map(i => <div key={i} className="ccat-tag-skeleton animate-pulse"></div>)}
                </div>
                <div className="ccat-grid">
                  {Array.from({length:6}).map((_,i) => <div key={i} className="ccat-card-skeleton animate-pulse"></div>)}
                </div>
              </div>
            ) : error ? (
              <div className="catalog-error-panel">
                <div className="error-icon-wrapper">⚠️</div>
                <h3 className="error-title">Offer Sheet Unavailable</h3>
                <p className="error-desc">{error}</p>
                <p className="error-contact-prompt">Please reach out directly to our trade desk via WhatsApp or Email to request the latest pricing and sample availability:</p>
                <div className="error-contact-buttons">
                  <a href="https://wa.me/919148025018" target="_blank" rel="noopener noreferrer" className="error-btn whatsapp-link">
                    <svg className="error-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path></svg>
                    Chat on WhatsApp
                  </a>
                  <a href="mailto:info@triventaexports.com" className="error-btn email-link">
                    <svg className="error-btn-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path><polyline points="22,6 12,13 2,6"></polyline></svg>
                    Email Trade Desk
                  </a>
                </div>
              </div>
            ) : (
              <>
                {/* Catalogue Header Row with Tags and Search */}
                <div className="ccat-header-row">
                  {/* Category Tags */}
                  <div className="ccat-tags" role="group" aria-label="Filter varieties by type">
                    {TYPE_GROUPS.map(group => {
                      const count = beans.filter(b => beanMatchesGroup(b, group.key)).length;
                      return (
                        <button
                          key={group.key}
                          type="button"
                          aria-pressed={catGroup === group.key}
                          className={`ccat-tag ${catGroup === group.key ? 'active' : ''}`}
                          onClick={() => {
                            setCatGroup(group.key);
                            setSelectedDetailBeanId(null);
                          }}
                        >
                          {group.label}
                          <span className="ccat-tag-count">{count}</span>
                        </button>
                      );
                    })}
                  </div>

                  {/* General Search Form */}
                  <form
                    onSubmit={(e) => { e.preventDefault(); setCatSearchQuery(catSearchInput); }}
                    className="ccat-search-form"
                  >
                    <div className="ccat-search-wrapper">
                      <input
                        type="text"
                        className="ccat-search-input"
                        placeholder="Search varieties..."
                        value={catSearchInput}
                        onChange={(e) => setCatSearchInput(e.target.value)}
                      />
                      {catSearchInput && (
                        <button
                          type="button"
                          className="ccat-search-clear"
                          onClick={() => { setCatSearchInput(''); setCatSearchQuery(''); }}
                          aria-label="Clear search"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                    <button type="submit" className="ccat-search-submit">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                      </svg>
                      Search
                    </button>
                  </form>
                </div>

                {/* Card Grid */}
                {filteredGroupBeans.length > 0 ? (
                  <div className="ccat-grid">
                    {filteredGroupBeans.map(bean => {
                      const isInCart = selectedBeanIds.includes(bean.id);
                      return (
                        <div
                          key={bean.id}
                          className={`ccat-card ${isInCart ? 'in-cart' : ''}`}
                        >
                          <div className="ccat-card-header">
                            <div className="ccat-card-meta">
                              <span className="ccat-card-origin">{bean.origin}</span>
                              {bean.availability && (() => {
                                const text = bean.availability.toLowerCase();
                                let statusClass = 'available'; // Default green
                                if (text.includes('demand')) {
                                  statusClass = 'on-demand'; // Orange
                                } else if (text.includes('limit')) {
                                  statusClass = 'limited'; // Red
                                }
                                return (
                                  <span className={`ccat-avail-badge ${statusClass}`}>
                                    {bean.availability}
                                  </span>
                                );
                              })()}
                            </div>
                            <h3 className="ccat-card-name">{bean.name}</h3>
                            {bean.gradeCode && (
                              <span className="ccat-card-grade">{bean.gradeCode}</span>
                            )}
                          </div>
                          <div className="ccat-card-actions">
                            <button
                              type="button"
                              className={`ccat-sample-btn ${isInCart ? 'selected' : ''}`}
                              onClick={() => handleToggleSelectBean(bean.id)}
                            >
                              {isInCart ? (
                                <><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14"><polyline points="20 6 9 17 4 12"></polyline></svg> Added</>
                              ) : 'Request Sample'}
                            </button>
                            <button
                              type="button"
                              className="ccat-details-btn"
                              onClick={() => setSelectedDetailBeanId(bean.id)}
                            >
                              Details
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="13" height="13">
                                <polyline points="9 18 15 12 9 6"></polyline>
                              </svg>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="empty-state">
                    <p>No varieties found matching "{catSearchQuery}" in {catGroup}.</p>
                    <button
                      type="button"
                      className="reset-filters-btn"
                      onClick={() => { setCatSearchInput(''); setCatSearchQuery(''); }}
                    >
                      Reset Search
                    </button>
                  </div>
                )}

                {/* Pop-out Vertical Contrast Details Modal */}
                {selectedDetailBeanId && (() => {
                  const detailBean = beans.find(b => b.id === selectedDetailBeanId);
                  if (!detailBean) return null;
                  const isInCart = selectedBeanIds.includes(detailBean.id);
                  return (
                    <div className="ccat-modal-overlay" onClick={() => setSelectedDetailBeanId(null)}>
                      <div className="ccat-modal-card" onClick={(e) => e.stopPropagation()}>
                        <button
                          type="button"
                          className="ccat-modal-close"
                          onClick={() => setSelectedDetailBeanId(null)}
                          aria-label="Close details"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                          </svg>
                        </button>

                        <div className="ccat-modal-content">
                          {detailBean.availability && (() => {
                            const text = detailBean.availability.toLowerCase();
                            let statusClass = 'available'; // Default green
                            if (text.includes('demand')) {
                              statusClass = 'on-demand'; // Orange
                            } else if (text.includes('limit')) {
                              statusClass = 'limited'; // Red
                            }
                            return (
                              <div className="ccat-modal-tag-row">
                                <span className={`ccat-avail-badge ${statusClass}`}>
                                  {detailBean.availability}
                                </span>
                              </div>
                            );
                          })()}

                          <div className="ccat-modal-meta">
                            <span className="ccat-modal-origin">{detailBean.origin}</span>
                          </div>

                          <h3 className="ccat-modal-name">{detailBean.name}</h3>
                          
                          {detailBean.gradeCode && (
                            <div className="ccat-modal-grade-wrapper">
                              <span className="ccat-modal-grade">{detailBean.gradeCode}</span>
                            </div>
                          )}

                          <div className="ccat-modal-divider"></div>

                          <div className="ccat-modal-section">
                            <h4 className="ccat-modal-sec-title">Description</h4>
                            <p className="ccat-modal-desc">
                              {detailBean.refersText ? `${detailBean.refersText} ${detailBean.description}` : detailBean.description}
                            </p>
                          </div>

                          <div className="ccat-modal-section">
                            <h4 className="ccat-modal-sec-title">Specifications</h4>
                            <div className="ccat-modal-specs">
                              {detailBean.process && (
                                <div className="ccat-modal-spec">
                                  <span className="ccat-modal-spec-label">Process</span>
                                  <span className="ccat-modal-spec-val">{detailBean.process}</span>
                                </div>
                              )}
                              {detailBean.type && (
                                <div className="ccat-modal-spec">
                                  <span className="ccat-modal-spec-label">Type</span>
                                  <span className="ccat-modal-spec-val">{detailBean.type}</span>
                                </div>
                              )}
                              {detailBean.altitude && (
                                <div className="ccat-modal-spec">
                                  <span className="ccat-modal-spec-label">Altitude</span>
                                  <span className="ccat-modal-spec-val">{detailBean.altitude}</span>
                                </div>
                              )}
                              {detailBean.harvest && (
                                <div className="ccat-modal-spec">
                                  <span className="ccat-modal-spec-label">Harvest</span>
                                  <span className="ccat-modal-spec-val">{detailBean.harvest}</span>
                                </div>
                              )}
                              {detailBean.sieve && (
                                <div className="ccat-modal-spec">
                                  <span className="ccat-modal-spec-label">Sieve Size</span>
                                  <span className="ccat-modal-spec-val">{detailBean.sieve}</span>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="ccat-modal-actions">
                          <button
                            type="button"
                            className={`ccat-modal-action-btn ${isInCart ? 'selected' : ''}`}
                            onClick={() => handleToggleSelectBean(detailBean.id)}
                          >
                            {isInCart ? (
                              <><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="15" height="15"><polyline points="20 6 9 17 4 12"></polyline></svg> Added to Sample Request</>
                            ) : 'Request Sample'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </>
            )}

          </div>

          {/* Selected Bean Floating Action Bar */}
          {selectedBeanIds.length > 0 && (
            <div className="slide-cart animate-slide-up" role="region" aria-label="Sample cart">
              <div className="cart-content">
                <div className="cart-header">
                  <strong>Sample Cart</strong>
                  <span className="cart-count">{selectedBeanIds.length}</span>
                </div>
                <div className="cart-items">
                  {beans.filter(b => selectedBeanIds.includes(b.id)).map(b => (
                    <div className="cart-item" key={b.id}>
                      <div className="cart-item-name">{b.name}</div>
                      <div className="cart-item-actions">
                        <button type="button" className="cart-remove-btn" onClick={() => handleToggleSelectBean(b.id)}>Remove</button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="cart-actions">
                  <button type="button" className="cart-clear-btn" onClick={handleClearSelection}>Clear</button>
                  <button type="button" className="cart-proceed-btn" onClick={() => handleOpenSampleModal(selectedBeanIds[0])}>Proceed to Sample Request</button>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Guide Section */}
        <section id="guide" className="guide-section">
          <div className="guide-container">
            <div className="section-header text-center">
              <h2 className="section-title">Indian Green Coffee Grades &amp; Sieve Matrix</h2>
              <p className="section-subtitle">Understanding the official types, screen sizes, and grades under Indian export standards.</p>
            </div>

            <div className="guide-grid">
              <div className="guide-card">
                <h3 className="guide-card-title">1. Primary Green Coffee Types</h3>
                <div className="guide-types-list">
                  <div className="guide-type-item">
                    <span className="type-title">Plantation Coffee (Washed Arabica)</span>
                    <p className="type-desc">Raw cherries are pulped, fermented, and washed. Yields clean, uniform, bluish-green beans with a clean cup profile.</p>
                  </div>
                  <div className="guide-type-item">
                    <span className="type-title">Parchment Coffee (Washed Robusta)</span>
                    <p className="type-desc">India is world-renowned for high-quality washed Robustas, delivering a clean, non-rubbery, high-caffeine crema base.</p>
                  </div>
                  <div className="guide-type-item">
                    <span className="type-title">Cherry Coffee (Natural / Sun-Dried)</span>
                    <p className="type-desc">The whole coffee cherry dries intact in the sun. Raw beans are duller and yellowish-green, yielding a sweet, fruit-forward profile.</p>
                  </div>
                </div>
              </div>

              <div className="guide-card">
                <h3 className="guide-card-title">2. Sizing Sieve Standards</h3>
                <div className="guide-table-wrapper">
                  <table className="guide-table">
                    <thead>
                      <tr>
                        <th>Grade Name</th>
                        <th>Sieve / Screen Metric</th>
                        <th>Description</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td><strong>AAA</strong> (MNEB)</td>
                        <td>Screen 19+ (7.50 mm)</td>
                        <td>The largest beans available. Perfect uniformity, zero defects.</td>
                      </tr>
                      <tr>
                        <td><strong>AA</strong> (Plantation)</td>
                        <td>Screen 18 (7.14 mm)</td>
                        <td>Standard premium export grade. Exceptionally bold and uniform.</td>
                      </tr>
                      <tr>
                        <td><strong>A</strong> (Cherry/Parchment)</td>
                        <td>Screen 17 (6.75 mm)</td>
                        <td>Most common, recognized export grade. Balance and versatility.</td>
                      </tr>
                      <tr>
                        <td><strong>AB</strong> (Parchment/Cherry)</td>
                        <td>Screens 15 and 16</td>
                        <td>Consistent mixed blend size. Solid extraction uniformity.</td>
                      </tr>
                      <tr>
                        <td><strong>PB</strong> (Peaberry)</td>
                        <td>Peaberry Sieve</td>
                        <td>Single round bean mutations. Rolled evenly in roasters.</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Sourcing & Export Process */}
        <section id="process" className="process-section">
          <div className="process-inner">
            <div className="section-header text-center">
              <h2 className="section-title">The Green Sourcing Journey</h2>
              <p className="section-subtitle">Traceable and verified steps from Coffee Boards to international ports.</p>
            </div>

            <div className="process-container">
              <div className="process-nav">
                {timelineSteps.map((step, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`process-nav-item ${activeStep === idx ? 'active' : ''}`}
                    onClick={() => setActiveStep(idx)}
                  >
                    <span className="step-num">0{idx + 1}</span>
                    <span className="step-title">{step.title}</span>
                  </button>
                ))}
              </div>

              <div className="process-content-card">
                <span className="card-phase-label">{timelineSteps[activeStep].subtitle}</span>
                <h3 className="card-step-title">{timelineSteps[activeStep].title}</h3>
                <p className="card-step-desc">{timelineSteps[activeStep].desc}</p>

                <div className="card-navigation-btns">
                  <button
                    type="button"
                    className="step-arrow-btn"
                    disabled={activeStep === 0}
                    onClick={() => setActiveStep(p => Math.max(0, p - 1))}
                    aria-label="Previous step"
                  >
                    ← Previous
                  </button>
                  <button
                    type="button"
                    className="step-arrow-btn"
                    disabled={activeStep === timelineSteps.length - 1}
                    onClick={() => setActiveStep(p => Math.min(timelineSteps.length - 1, p + 1))}
                    aria-label="Next step"
                  >
                    Next →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Certifications & Compliance Section */}
        <section id="certifications" className="certifications-section">
          <div className="certifications-container">
            <div className="section-header text-center">
              <h2 className="section-title">Verified Export Certifications</h2>
              <p className="section-subtitle">Triventa exports under strict global compliance with trusted certification partners.</p>
            </div>
            <div className="certifications-strip">
              <div className="cert-logo-item">
                <img src="/Certify/Coffee%20Board.jpg" alt="Coffee Board of India logo" className="cert-logo" />
              </div>
              <div className="cert-logo-item">
                <img src="/Certify/DGFT.png" alt="DGFT logo" className="cert-logo" />
              </div>
              <div className="cert-logo-item">
                <img src="/Certify/ICEGATE.png" alt="ICEGATE logo" className="cert-logo" />
              </div>
              <div className="cert-logo-item">
                <img src="/Certify/MCA.jpg" alt="Ministry of Corporate Affairs logo" className="cert-logo" />
              </div>
            </div>
          </div>
        </section>

        {/* Shipping and Quote Calculator Section */}
        <section id="calculator" className="calculator-section">
          <div className="calculator-container">
            <div className="section-header text-center">
              <h2 className="section-title">Custom Export Calculator</h2>
              <p className="section-subtitle">Simulate shipping weight, bag allocations, and FOB values instantly.</p>
            </div>

            <QuoteCalculator
              beans={beans}
              onOpenSampleModal={handleOpenSampleModal}
              selectedBeanIds={selectedBeanIds}
            />
          </div>
        </section>

        {/* Newsletter / Contact Section */}
        <section id="about" className="contact-banner">
          <div className="contact-banner-container">
            <div className="banner-content text-center">
              <div className="section-header text-center">
                <h2 className="section-title">Receive Harvest Alerts &amp; Offer Lists</h2>
                <p className="section-subtitle">Subscribe to receive green coffee micro-lot allocations, pre-harvest cupping sheets, and shipping schedules.</p>
              </div>
              <form
                name="offer-list"
                method="POST"
                data-netlify="true"
                netlify-honeypot="bot-field"
                onSubmit={handleOfferSubmit}
                className="subscribe-form"
              >
                <input type="hidden" name="form-name" value="offer-list" />
                <input type="hidden" name="bot-field" />
                <input
                  type="email"
                  name="email"
                  className="sub-input"
                  placeholder="Enter business email address"
                  value={offerEmail}
                  onChange={(e) => setOfferEmail(e.target.value)}
                  required
                />
                <button type="submit" className="sub-btn">
                  Join Offer List
                </button>
              </form>
              <div className="contact-details">
                <span>Phone: <a href="tel:+919148025018"><strong>+91 91480 25018</strong></a></span>
                <span>Email: <a href="mailto:info@triventaexports.com"><strong>info@triventaexports.com</strong></a></span>
              </div>
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="site-footer">
          <div className="footer-container">
            <div className="footer-cols">
              <div className="footer-links-col footer-about-col">
                <h4 className="footer-title">About Us</h4>
                <p>Triventa Exports is a premium exporter of specialty green coffee from Karnataka.</p>
                <p><strong>GSTIN:</strong> 29AAMCT6839P1Z5</p>
                <p><strong>CIN:</strong> U46209KA2026PTC214010</p>
                <p>Corporate Office: Mangalore, Karnataka, India</p>
              </div>

              <div className="footer-links-col">
                <h4 className="footer-title">Legal</h4>
                <a href="/privacy" onClick={(e) => { e.preventDefault(); navigateTo('/privacy'); }}>Privacy Policy</a>
                <a href="/cookies" onClick={(e) => { e.preventDefault(); navigateTo('/cookies'); }}>Cookies</a>
                <a href="/terms" onClick={(e) => { e.preventDefault(); navigateTo('/terms'); }}>Terms and Conditions</a>
              </div>

              <div className="footer-links-col">
                <h4 className="footer-title">Logistics &amp; Sourcing</h4>
                <a href="#calculator">FOB Calculator</a>
                <a href="#process">Sourcing Journey</a>
                <a href="#" onClick={(e) => { e.preventDefault(); setIsModalOpen(true); }}>Request Samples</a>
              </div>

              <div className="footer-links-col">
                <h4 className="footer-title">Coffee Grades</h4>
                <a href="#origins">Arabica Plantation AA (PL AA)</a>
                <a href="#origins">Robusta Parchment AB (RP AB)</a>
                <a href="#origins">Arabica Cherry A (AC A)</a>
                <a href="#origins">Mysore Nuggets Extra Bold (PL AAA)</a>
                <a href="#origins">Robusta Kaapi Royale (RKR)</a>
              </div>
            </div>
            <div className="footer-bottom-row">
              <span className="copyright">© 2026 Triventa Exports Private Limited. All rights reserved.</span>
            </div>
          </div>
        </footer>

      </div>

      {/* Interactive Booking Modal */}
      {isModalOpen && (
        <SampleModal
          isOpen={isModalOpen}
          onClose={() => setIsModalOpen(false)}
          beans={beans}
          initialSelectedBeanId={modalInitialBeanId}
          initialQuantity={modalInitialQty}
        />
      )}
    </>
  );
}

export default App;
