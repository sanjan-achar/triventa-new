import { useState, useEffect, useRef, startTransition } from 'react';
import './App.css';
import arabicaCategoryImg from './assets/category-arabica.jpg';
import robustaCategoryImg from './assets/category-robusta.jpg';
import specialityCategoryImg from './assets/category-speciality.jpg';
import pillarSourcingImg from './assets/pillar-sourcing.jpg';
import pillarUnroastedImg from './assets/pillar-unroasted.jpg';
import pillarShippingImg from './assets/pillar-shipping.jpg';
import BeanCard from './components/BeanCard';
import PhotoGallery from './components/PhotoGallery';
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
  // Catalogue state
  const [selectedGradeGroup, setSelectedGradeGroup] = useState(null);
  const [selectedDetailBeanId, setSelectedDetailBeanId] = useState(null);

  // Timeline active step
  const [activeStep, setActiveStep] = useState(0);

  // Mobile menu state
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // Smart navbar state
  const [isHeaderHidden, setIsHeaderHidden] = useState(false);
  const [isHeaderScrolled, setIsHeaderScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('');
  const lastScrollYRef = useRef(0);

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

  const NAV_ITEMS = [
    { id: 'about', label: 'About Us' },
    { id: 'origins', label: 'Catalogue' },
    { id: 'guide', label: 'Grades Guide' },
    { id: 'process', label: 'Sourcing Journey' },
    { id: 'certifications', label: 'Certifications' },
    { id: 'calculator', label: 'FOB Calculator' },
    { id: 'gallery', label: 'Gallery' },
    { id: 'contact', label: 'Contact Us' },
  ];

  // Smart navbar: transparent over hero -> frosted glass on scroll, auto-hide on scroll down, active section highlight
  useEffect(() => {
    if (isInitialLoading || currentPath !== '/') {
      return;
    }

    lastScrollYRef.current = Math.max(window.scrollY || 0, 0);
    let scrollRafId = null;

    const updateGradientVars = (scrollY) => {
      const maxScroll = Math.max(
        document.documentElement.scrollHeight - window.innerHeight,
        1
      );
      const progress = Math.min(Math.max(scrollY / maxScroll, 0), 1);
      const rootStyle = document.documentElement.style;
      rootStyle.setProperty('--scroll-progress', progress.toFixed(4));
      rootStyle.setProperty('--grad-hue', `${(-18 + progress * 72).toFixed(2)}deg`);
      rootStyle.setProperty('--grad-angle', `${(130 + progress * 90).toFixed(2)}deg`);
      rootStyle.setProperty('--grad-shift-x', `${(Math.sin(progress * Math.PI * 2) * 14).toFixed(2)}%`);
      rootStyle.setProperty('--grad-shift-y', `${(progress * -20).toFixed(2)}%`);
      rootStyle.setProperty('--grad-orb-x', `${(Math.cos(progress * Math.PI * 1.5) * 16).toFixed(2)}%`);
      rootStyle.setProperty('--grad-orb-y', `${(-10 + progress * 26).toFixed(2)}%`);
    };

    const handleScroll = () => {
      const currentY = Math.max(window.scrollY || 0, 0);
      setIsHeaderScrolled(currentY > 56);

      if (scrollRafId === null) {
        scrollRafId = window.requestAnimationFrame(() => {
          updateGradientVars(Math.max(window.scrollY || 0, 0));
          scrollRafId = null;
        });
      }

      if (currentY < 56 || isMobileMenuOpen) {
        setIsHeaderHidden(false);
        lastScrollYRef.current = currentY;
        if (currentY < 160) {
          setActiveSection('');
        }
        return;
      }

      const delta = currentY - lastScrollYRef.current;
      if (Math.abs(delta) > 8) {
        setIsHeaderHidden(delta > 0 && currentY > 120);
        lastScrollYRef.current = currentY;
      }
    };

    updateGradientVars(lastScrollYRef.current);
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleScroll, { passive: true });

    const sectionIds = ['about', 'origins', 'guide', 'process', 'certifications', 'calculator', 'gallery', 'contact'];
    const sections = sectionIds.map((id) => document.getElementById(id)).filter(Boolean);
    let observer;

    if (sections.length > 0 && 'IntersectionObserver' in window) {
      const visibleMap = new Map();
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              visibleMap.set(entry.target.id, entry.boundingClientRect.top);
            } else {
              visibleMap.delete(entry.target.id);
            }
          });
          if (visibleMap.size > 0) {
            const topmost = sectionIds.find((id) => visibleMap.has(id));
            if (topmost) setActiveSection(topmost);
          } else if ((window.scrollY || 0) < 200) {
            setActiveSection('');
          }
        },
        { rootMargin: '-28% 0px -52% 0px', threshold: 0 }
      );
      sections.forEach((section) => observer.observe(section));
    }

    return () => {
      window.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', handleScroll);
      if (scrollRafId !== null) window.cancelAnimationFrame(scrollRafId);
      if (observer) observer.disconnect();
    };
  }, [isInitialLoading, currentPath, isMobileMenuOpen]);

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
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
    const applySystemTheme = (event) => {
      document.documentElement.classList.toggle('dark-theme', event.matches);
    };

    applySystemTheme(systemTheme);
    systemTheme.addEventListener('change', applySystemTheme);
    return () => systemTheme.removeEventListener('change', applySystemTheme);
  }, []);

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

  const handleClearSelection = () => {
    setSelectedBeanIds([]);
  };

  const CATALOG_GROUPS = [
    {
      key: 'Arabica',
      label: 'Arabica',
      desc: 'Washed and natural Arabica grades',
      image: arabicaCategoryImg,
      imageAlt: 'Raw unroasted green Arabica coffee beans',
    },
    {
      key: 'Robusta',
      label: 'Robusta',
      desc: 'Parchment and cherry Robusta grades',
      image: robustaCategoryImg,
      imageAlt: 'Raw unroasted green Robusta coffee beans',
    },
    {
      key: 'Speciality',
      label: 'Speciality Grades',
      desc: 'Distinctive, high-quality Indian coffee grades',
      image: specialityCategoryImg,
      imageAlt: 'Bold unroasted green speciality grade coffee beans',
    },
  ];

  function beanMatchesGroup(bean, group) {
    const categoryTags = {
      Arabica: ['arabica'],
      Robusta: ['robusta'],
      Speciality: [
        'speciality',
        'specialty',
        'speciality grade',
        'specialty grade',
        'speciality grades',
        'specialty grades',
        'speciality blend',
        'specialty blend',
        'speciality blends',
        'specialty blends',
      ],
    };

    if (bean.tag !== undefined) {
      const tags = String(bean.tag ?? '')
        .split(/[,;|/]+/)
        .map(tag => tag.trim().toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' '))
        .filter(Boolean);
      return tags.some(tag => categoryTags[group]?.includes(tag));
    }

    // Older local fallback records predate the spreadsheet Tags column.
    const fields = [bean.name, bean.type, bean.process, bean.refersText, bean.description]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    if (group === 'Arabica') return fields.includes('arabica');
    if (group === 'Robusta') return fields.includes('robusta');
    if (group === 'Speciality') {
      return ['speciality', 'specialty', 'apex'].some(term => fields.includes(term));
    }
    return false;
  }

  const timelineSteps = [
    {
      title: "Direct Coffee Sourcing",
      subtitle: "Phase 1: Sourcing & Procurement",
      desc: "We source carefully selected green coffee beans through established local auction networks and trusted suppliers, ensuring quality, traceability, and transparency throughout the procurement process."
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
        <header
          className={`site-header${isHeaderScrolled ? ' scrolled' : ''}${isHeaderHidden && !isMobileMenuOpen ? ' hidden' : ''}`}
        >
          <div className="header-container">
            <a href="/" className="logo-container logo-link">
              <span
                className="logo-image"
                aria-label="Triventa Exports Logo"
                role="img"
              />
              <span className="logo-text">TRIVENTA EXPORTS</span>
            </a>
            <nav className="site-nav" aria-label="Primary navigation">
              {NAV_ITEMS.map((item) => (
                <a
                  key={item.id}
                  href={`#${item.id}`}
                  className={activeSection === item.id ? 'active' : undefined}
                  aria-current={activeSection === item.id ? 'location' : undefined}
                >
                  {item.label}
                </a>
              ))}
            </nav>
            <div className="header-actions">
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
                aria-expanded={isMobileMenuOpen}
                aria-controls="mobile-navigation"
              >
                <span className="hamburger-bar"></span>
                <span className="hamburger-bar"></span>
                <span className="hamburger-bar"></span>
              </button>
            </div>
          </div>
        </header>

        {/* Mobile Navigation Drawer */}
        <div id="mobile-navigation" className={`mobile-nav-drawer ${isMobileMenuOpen ? 'open' : ''}`}>
          <a href="/" className="mobile-nav-brand logo-link" onClick={() => setIsMobileMenuOpen(false)}>
            <span className="logo-image" aria-label="Triventa Exports Logo" role="img" />
            <span className="logo-text">TRIVENTA EXPORTS</span>
          </a>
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
          <nav className="mobile-nav-links" aria-label="Mobile navigation">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.id}
                href={`#${item.id}`}
                className={activeSection === item.id ? 'active' : undefined}
                aria-current={activeSection === item.id ? 'location' : undefined}
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {item.label}
              </a>
            ))}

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
          <div className="hero-container hero-centered animate-fade-in">
            <span className="hero-badge">Coffee Exporters from KARNATAKA.</span>
            <h1 className="hero-title">
              Your Gateway to Indian Green Coffee
            </h1>
            <p className="hero-description">
              Triventa Exports specialises in sourcing and exporting premium unroasted Arabica and Robusta coffee from Karnataka, India. Through our network of growers, estates and established suppliers, we connect international buyers with quality Indian coffee and dependable export solutions.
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
              <div className="stat-item">
                <span className="stat-number">Karnataka</span>
                <span className="stat-label">Indian coffee origin</span>
              </div>
              <div className="stat-item">
                <span className="stat-number">Arabica &amp; Robusta</span>
                <span className="stat-label">Green coffee varieties</span>
              </div>
              <div className="stat-item">
                <span className="stat-number">Worldwide</span>
                <span className="stat-label">Export destinations</span>
              </div>
            </div>
          </div>
        </section>

        {/* About Us Section */}
        <section id="about" className="about-contact-section about-page-section">
          <div className="about-contact-container about-only-container">
            <div className="about-section-heading">
              <span className="about-contact-eyebrow">ABOUT TRIVENTA</span>
              <h2 className="about-section-title">About Us</h2>
            </div>
            <div className="about-section-content">
              <p>
                Triventa Exports specialises in sourcing and exporting premium unroasted Arabica and Robusta coffee from Karnataka, India. Through our network of growers, estates and established suppliers, we connect international buyers with quality Indian coffee and dependable export solutions.
              </p>
              <a className="about-contact-journey-link" href="#process">
                Discover our sourcing journey <span aria-hidden="true">→</span>
              </a>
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
                <div className="pillar-media">
                  <img
                    src={pillarSourcingImg}
                    alt="Freshly harvested ripe red coffee cherries in a woven basket at a Karnataka coffee estate"
                    className="pillar-image"
                    style={{ objectPosition: 'center 55%' }}
                    loading="lazy"
                  />
                </div>
                <h3 className="pillar-title">Direct coffee sourcing</h3>
                <p className="pillar-description">
                  We source coffee directly from trusted growers, estates and established suppliers across Karnataka, ensuring consistent quality, authenticity and reliable traceability.
                </p>
              </div>
              <div className="pillar-card">
                <div className="pillar-media">
                  <img
                    src={pillarUnroastedImg}
                    alt="Grower turning unroasted green coffee beans drying on raised beds under the sun"
                    className="pillar-image"
                    style={{ objectPosition: 'center 30%' }}
                    loading="lazy"
                  />
                </div>
                <h3 className="pillar-title">100% Unroasted Green</h3>
                <p className="pillar-description">
                  We specialize strictly in raw green beans. By maintaining control over milling, moisture (10-12%), and bagging, we protect flavor potentials.
                </p>
              </div>
              <div className="pillar-card">
                <div className="pillar-media">
                  <img
                    src={pillarShippingImg}
                    alt="Jute export bags of green coffee stacked on pallets inside a shipping container"
                    className="pillar-image"
                    style={{ objectPosition: 'center 45%' }}
                    loading="lazy"
                  />
                </div>
                <h3 className="pillar-title">Seamless Shipping</h3>
                <p className="pillar-description">
                  We oversee the complete export process, from quality packaging and export documentation to customs clearance and international freight, ensuring seamless delivery to destinations worldwide.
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
              <p className="section-subtitle">Choose a coffee category to browse available grades and view their specifications.</p>
            </div>

            {/* Coffee category tiles */}
            {isLoading ? (
              <div className="ccat-loading">
                <div className="ccat-category-grid">
                  {Array.from({ length: 3 }, (_, i) => <div key={i} className="ccat-category-skeleton animate-pulse"></div>)}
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
                <div className="ccat-category-grid">
                  {CATALOG_GROUPS.map(group => {
                    const count = beans.filter(bean => beanMatchesGroup(bean, group.key)).length;
                    return (
                      <button
                        key={group.key}
                        type="button"
                        className="ccat-category-tile"
                        onClick={() => setSelectedGradeGroup(group.key)}
                        aria-haspopup="dialog"
                        aria-label={`Browse ${group.label} (${count} ${count === 1 ? 'grade' : 'grades'})`}
                      >
                        <span className="ccat-category-media">
                          <img
                            src={group.image}
                            alt={group.imageAlt}
                            className="ccat-category-image"
                            loading="lazy"
                          />
                        </span>
                        <span className="ccat-category-body">
                          <span className="ccat-category-title">{group.label}</span>
                          <span className="ccat-category-description">{group.desc}</span>
                          <span className="ccat-category-footer">
                            <span>{count} {count === 1 ? 'grade' : 'grades'}</span>
                            <span className="ccat-category-link">Explore grades <span aria-hidden="true">→</span></span>
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedGradeGroup && (() => {
                  const group = CATALOG_GROUPS.find(item => item.key === selectedGradeGroup);
                  if (!group) return null;
                  const groupBeans = beans.filter(bean => beanMatchesGroup(bean, group.key));
                  return (
                    <div className="ccat-modal-overlay" onClick={() => setSelectedGradeGroup(null)}>
                      <div
                        className="ccat-modal-card ccat-grade-picker"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="ccat-grade-picker-title"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="ccat-modal-close"
                          onClick={() => setSelectedGradeGroup(null)}
                          aria-label="Close grade selection"
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18">
                            <line x1="18" y1="6" x2="6" y2="18"></line>
                            <line x1="6" y1="6" x2="18" y2="18"></line>
                          </svg>
                        </button>
                        <div className="ccat-modal-content">
                          <span className="ccat-modal-origin">{group.label}</span>
                          <h3 className="ccat-modal-name" id="ccat-grade-picker-title">Available grades</h3>
                          <p className="ccat-grade-picker-subtitle">Select a grade to view its product specifications.</p>
                          {groupBeans.length > 0 ? (
                            <div className="ccat-grade-list">
                              {groupBeans.map(bean => (
                                <button
                                  key={bean.id}
                                  type="button"
                                  className="ccat-grade-option"
                                  onClick={() => {
                                    setSelectedGradeGroup(null);
                                    setSelectedDetailBeanId(bean.id);
                                  }}
                                >
                                  <span className="ccat-grade-option-content">
                                    <span className="ccat-grade-option-name">{bean.name}</span>
                                    <span className="ccat-grade-option-origin">{bean.origin}</span>
                                    {(() => {
                                      const availability = String(bean.availability ?? '').toLowerCase();
                                      const isOnDemand = /demand|inquire|enquire|limited|unavailable|out of stock/.test(availability);
                                      return (
                                        <span className={`ccat-grade-option-availability ${isOnDemand ? 'on-demand' : 'available'}`}>
                                          <span className="ccat-availability-dot" aria-hidden="true"></span>
                                          {isOnDemand ? 'Available on Request' : 'Available'}
                                        </span>
                                      );
                                    })()}
                                  </span>
                                  <span className="ccat-grade-option-meta">
                                    {bean.gradeCode && <span className="ccat-modal-grade">{bean.gradeCode}</span>}
                                    <span className="ccat-grade-option-arrow" aria-hidden="true">→</span>
                                  </span>
                                </button>
                              ))}
                            </div>
                          ) : (
                            <p className="ccat-grade-empty">No grades are currently listed in this category.</p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })()}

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
                        <td>Extra-large beans with consistent sizing, carefully graded for quality and uniformity.</td>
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

        {/* Dynamic Estate Gallery Section */}
        <PhotoGallery />

        {/* Get in Touch Section */}
        <section id="contact" className="about-contact-section">
          <div className="about-contact-container contact-layout">
            <div className="contact-intro">
              <span className="about-contact-eyebrow">TRADE DESK</span>
              <h2 className="about-section-title">Get in Touch</h2>
              <p className="contact-intro-copy">
                Contact our team for export enquiries, grade availability, and sample requests.
              </p>
              <a
                className="about-contact-whatsapp-btn"
                href="https://web.whatsapp.com/send?phone=919148025018"
                target="_blank"
                rel="noopener noreferrer"
              >
                Connect
              </a>
            </div>

            <div className="contact-details-list">
              <a className="contact-detail-item" href="tel:+919148025018">
                <span>Phone</span>
                <strong>+91 91480 25018</strong>
                <span className="contact-detail-arrow" aria-hidden="true">↗</span>
              </a>
              <a className="contact-detail-item" href="mailto:info@triventaexports.com">
                <span>Email</span>
                <strong>info@triventaexports.com</strong>
                <span className="contact-detail-arrow" aria-hidden="true">↗</span>
              </a>
              <div className="contact-detail-item contact-office-detail">
                <span>Corporate Office</span>
                <strong>Mangalore, Karnataka, India</strong>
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
                <a href="#contact">Get in Touch</a>
                <a href="#" onClick={(e) => { e.preventDefault(); setIsModalOpen(true); }}>Request Samples</a>
              </div>

              <div className="footer-links-col">
                <h4 className="footer-title">Catalogue</h4>
                {CATALOG_GROUPS.map((group) => (
                  <a key={group.key} href="#origins">
                    {group.label}
                  </a>
                ))}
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
