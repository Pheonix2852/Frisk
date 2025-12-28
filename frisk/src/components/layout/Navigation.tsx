import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { Shield, Menu, X, User, LogOut, Crown, Star, Sparkles, LayoutDashboard, Receipt } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import AuthModal from '@/components/auth/AuthModal';

// Plan badge component
function PlanBadge({ tier }: { tier: string }) {
  const tierLower = tier?.toLowerCase() || 'free';
  
  const tierConfig = {
    free: {
      label: 'Free',
      icon: Sparkles,
      bgColor: 'bg-gray-500/20',
      borderColor: 'border-gray-500/30',
      textColor: 'text-gray-400',
      iconColor: 'text-gray-400',
    },
    basic: {
      label: 'Basic',
      icon: Star,
      bgColor: 'bg-blue-500/20',
      borderColor: 'border-blue-500/30',
      textColor: 'text-blue-400',
      iconColor: 'text-blue-400',
    },
    premium: {
      label: 'Premium',
      icon: Crown,
      bgColor: 'bg-amber-500/20',
      borderColor: 'border-amber-500/30',
      textColor: 'text-amber-400',
      iconColor: 'text-amber-400',
    },
  };

  const config = tierConfig[tierLower as keyof typeof tierConfig] || tierConfig.free;
  const Icon = config.icon;

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-mono ${config.bgColor} ${config.textColor} border ${config.borderColor} rounded uppercase`}>
      <Icon className={`w-3 h-3 ${config.iconColor}`} />
      {config.label}
    </span>
  );
}

const navLinks = [
  { label: 'Scanner', href: '/scanner', isAnchor: false },
  { label: 'How It Works', href: '#how-it-works', isAnchor: true },
  { label: 'Pricing', href: '#pricing', isAnchor: true },
  { label: 'Extension', href: '#extension', isAnchor: true },
];

export function Navigation() {
  const navigate = useNavigate();
  
  const goToScanner = () => {
    navigate('/scanner');
  };
  const [isScrolled, setIsScrolled] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [showAuthModal, setShowAuthModal] = useState(false);
  const [authView, setAuthView] = useState<'login' | 'register'>('login');
  const [showUserMenu, setShowUserMenu] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const logoRef = useRef<HTMLDivElement>(null);
  const linksRef = useRef<HTMLDivElement>(null);
  const { user, logout, isAuthenticated } = useAuth();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };

    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    // Initial animation
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' } });

    tl.fromTo(
      logoRef.current,
      { opacity: 0, x: -30 },
      { opacity: 1, x: 0, duration: 0.8 }
    )
      .fromTo(
        linksRef.current?.children || [],
        { opacity: 0, y: -20 },
        { opacity: 1, y: 0, duration: 0.5, stagger: 0.1 },
        '-=0.4'
      );
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (showUserMenu && !target.closest('.user-menu-container')) {
        setShowUserMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [showUserMenu]);

  const handleNavClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    const target = document.querySelector(href);
    if (target) {
      gsap.to(window, {
        duration: 1,
        scrollTo: { y: target, offsetY: 80 },
        ease: 'power3.inOut',
      });
    }
    setIsMobileMenuOpen(false);
  };

  return (
    <nav
      ref={navRef}
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? 'bg-cyber-black/90 backdrop-blur-md border-b border-cyber-light/20'
          : 'bg-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 md:h-20">
          {/* Logo */}
          <Link to="/" ref={logoRef} className="flex items-center gap-3">
            <div className="relative">
              <Shield className="w-8 h-8 text-neon-teal" />
              <div className="absolute inset-0 bg-neon-teal/20 blur-xl rounded-full" />
            </div>
            <span className="font-grotesk text-xl font-bold text-white tracking-tight">
              FRISK
            </span>
            <span className="hidden sm:inline-block px-2 py-0.5 text-[10px] font-mono bg-neon-teal/10 text-neon-teal border border-neon-teal/30 rounded uppercase">
              v1.0
            </span>
          </Link>

          {/* Desktop Navigation */}
          <div ref={linksRef} className="hidden md:flex items-center gap-8">
            {navLinks.map((link) => (
              link.isAnchor ? (
                <a
                  key={link.label}
                  href={link.href}
                  onClick={(e) => handleNavClick(e, link.href)}
                  className="text-sm font-mono text-gray-400 hover:text-neon-teal transition-colors duration-200 uppercase tracking-wider"
                >
                  {link.label}
                </a>
              ) : (
                <Link
                  key={link.label}
                  to={link.href}
                  className="text-sm font-mono text-gray-400 hover:text-neon-teal transition-colors duration-200 uppercase tracking-wider"
                >
                  {link.label}
                </Link>
              )
            ))}
            
            {/* Auth Buttons */}
            {isAuthenticated ? (
              <div className="relative user-menu-container">
                <button
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-2 px-3 py-2 bg-neon-teal/10 border border-neon-teal/30 rounded-lg hover:bg-neon-teal/20 transition-colors"
                >
                  <User className="w-4 h-4 text-neon-teal" />
                  <span className="text-sm text-white">{user?.email.split('@')[0]}</span>
                  <PlanBadge tier={user?.subscription_tier || 'free'} />
                </button>
                
                {showUserMenu && (
                  <div className="absolute right-0 mt-2 w-56 bg-cyber-black/95 backdrop-blur-md border border-cyber-light/20 rounded-lg shadow-xl overflow-hidden">
                    <div className="px-4 py-3 border-b border-cyber-light/20">
                      <p className="text-xs text-gray-400">Signed in as</p>
                      <p className="text-sm text-white truncate">{user?.email}</p>
                      <div className="mt-2">
                        <PlanBadge tier={user?.subscription_tier || 'free'} />
                      </div>
                    </div>
                    <Link
                      to="/dashboard"
                      onClick={() => setShowUserMenu(false)}
                      className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-400 hover:text-neon-teal hover:bg-neon-teal/10 transition-colors"
                    >
                      <LayoutDashboard className="w-4 h-4" />
                      Dashboard
                    </Link>
                    <Link
                      to="/purchases"
                      onClick={() => setShowUserMenu(false)}
                      className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-400 hover:text-neon-teal hover:bg-neon-teal/10 transition-colors"
                    >
                      <Receipt className="w-4 h-4" />
                      Billing & Purchases
                    </Link>
                    <button
                      onClick={() => {
                        logout();
                        setShowUserMenu(false);
                      }}
                      className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-400 hover:text-red-400 hover:bg-red-400/10 transition-colors border-t border-cyber-light/20"
                    >
                      <LogOut className="w-4 h-4" />
                      Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <button
                  onClick={() => {
                    setAuthView('login');
                    setShowAuthModal(true);
                  }}
                  className="text-sm font-mono text-gray-400 hover:text-neon-teal transition-colors uppercase tracking-wider"
                >
                  Login
                </button>
                <Button
                  size="sm"
                  onClick={() => {
                    setAuthView('register');
                    setShowAuthModal(true);
                  }}
                >
                  Sign Up
                </Button>
              </div>
            )}
            
            <Button size="sm" variant="outline" onClick={goToScanner}>
              Launch Scanner
            </Button>
          </div>

          {/* Mobile Menu Button */}
          <button
            className="md:hidden p-2 text-gray-400 hover:text-neon-teal transition-colors"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Menu */}
        {isMobileMenuOpen && (
          <div className="md:hidden py-4 border-t border-cyber-light/20">
            <div className="flex flex-col gap-4">
              {navLinks.map((link) => (
                link.isAnchor ? (
                  <a
                    key={link.label}
                    href={link.href}
                    onClick={(e) => handleNavClick(e, link.href)}
                    className="text-sm font-mono text-gray-400 hover:text-neon-teal transition-colors duration-200 uppercase tracking-wider py-2"
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link
                    key={link.label}
                    to={link.href}
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="text-sm font-mono text-gray-400 hover:text-neon-teal transition-colors duration-200 uppercase tracking-wider py-2"
                  >
                    {link.label}
                  </Link>
                )
              ))}
              <Button 
                size="sm" 
                variant="outline" 
                className="mt-2" 
                onClick={() => {
                  goToScanner();
                  setIsMobileMenuOpen(false);
                }}
              >
                Launch Scanner
              </Button>
              
              {/* Mobile Auth Buttons */}
              {isAuthenticated ? (
                <div className="pt-4 border-t border-cyber-light/20">
                  <p className="text-xs text-gray-400 mb-2">Signed in as</p>
                  <p className="text-sm text-white mb-3">{user?.email}</p>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      logout();
                      setIsMobileMenuOpen(false);
                    }}
                    className="w-full"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    Logout
                  </Button>
                </div>
              ) : (
                <div className="pt-4 border-t border-cyber-light/20 flex flex-col gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setAuthView('login');
                      setShowAuthModal(true);
                      setIsMobileMenuOpen(false);
                    }}
                  >
                    Login
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setAuthView('register');
                      setShowAuthModal(true);
                      setIsMobileMenuOpen(false);
                    }}
                  >
                    Sign Up
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      
      {/* Auth Modal */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        defaultView={authView}
      />
    </nav>
  );
}
