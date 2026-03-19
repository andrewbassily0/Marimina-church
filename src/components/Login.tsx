// @ts-nocheck
import React, { useState, useEffect } from 'react';
import { useAppContext } from '../store/AppContext';
import { motion, AnimatePresence } from 'framer-motion';
import { User, Globe, MessageCircle, ChevronRight, ArrowRight } from 'lucide-react';

export const Login: React.FC = () => {
  const [id, setId] = useState('');
  const [error, setError] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [showContact, setShowContact] = useState(false);
  const [showLoginForm, setShowLoginForm] = useState(false);
  const [loading, setLoading] = useState(false);
  
  // Animation Sequence States
  const [greetingStep, setGreetingStep] = useState(0);
  
  const { login, t, language, toggleLanguage, performance } = useAppContext();

  useEffect(() => {
    if (showLoginForm || performance.reduceAnimations) {
      return;
    }

    const interval = setInterval(() => {
      setGreetingStep((prev) => (prev + 1) % 3);
    }, 3000); // Switch every 3 seconds

    return () => clearInterval(interval);
  }, [showLoginForm, performance.reduceAnimations]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    
    setError('');
    
    if (!id.trim()) {
      setError(language === 'ar' ? 'الرجاء إدخال كود التعريف' : 'Please enter identification code');
      return;
    }

    setLoading(true);
    try {
      const success = await login(id.trim());
      if (!success) {
        setError(language === 'ar' ? 'كود التعريف غير صحيح' : 'Invalid identification code');
      }
    } catch (err) {
      setError(language === 'ar' ? 'حدث خطأ أثناء تسجيل الدخول' : 'An error occurred during login');
    } finally {
      setLoading(false);
    }
  };

  // Apple-style easing
  const smoothEase = [0.22, 1, 0.36, 1] as const;

  return (
    <div className="min-h-[100dvh] w-full flex flex-col items-center justify-center text-white px-6 sm:px-8 relative overflow-hidden antialiased" dir={language === 'ar' ? 'rtl' : 'ltr'}>
      
      {/* Top Right Language Toggle */}
      <div className="absolute top-[calc(1rem+env(safe-area-inset-top))] right-6 sm:right-8 z-20">
        <button
          onClick={toggleLanguage}
          className="flex items-center gap-2 text-white hover:text-white/80 transition-colors"
        >
          <Globe size={18} className="text-white" />
          <span className="text-sm font-medium">{language === 'ar' ? 'English' : 'عربي'}</span>
        </button>
      </div>

      {/* دوائر إضاءة في الخلفية زي خلفيات الأيفون */}
      <div className="absolute top-[-10%] right-[-10%] w-96 h-96 bg-blue-600/20 rounded-full blur-[80px] transform-gpu pointer-events-none" />
      <div className="absolute bottom-[-10%] left-[-10%] w-96 h-96 bg-purple-600/20 rounded-full blur-[80px] transform-gpu pointer-events-none" />

      <AnimatePresence mode="wait">
        {!showLoginForm ? (
          <motion.div 
            key="welcome"
            initial={performance.reduceAnimations ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={performance.reduceAnimations ? { opacity: 0 } : { opacity: 0, scale: 1.05 }}
            transition={{ duration: 0.6, ease: "easeInOut" }}
            className="z-10 w-full h-full flex flex-col items-center justify-center gap-6 sm:gap-10 py-8"
          >
            {/* اللوجو */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 1.5, ease: smoothEase }}
              className="w-32 h-32 sm:w-40 sm:h-40 md:w-56 md:h-56 rounded-[2.5rem] shadow-2xl overflow-hidden flex items-center justify-center shrink-0 relative"
            >
               <img 
                src="https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/StMina.jpg/500px-StMina.jpg" 
                alt="St. Mina Logo" 
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover object-[50%_15%] absolute inset-0 transform-gpu"
              />
            </motion.div>

            {/* الكلمات الترحيبية - حجم جبار للموبايل */}
            <div className="flex items-center justify-center w-full px-4 relative h-20 sm:h-32">
              <AnimatePresence mode="wait">
                {greetingStep === 0 && (
                  <motion.h1
                    key="marhaba"
                    dir="rtl"
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -30 }}
                    transition={{ duration: 1.2, ease: smoothEase }}
                    className="text-[40px] sm:text-[50px] leading-none font-black tracking-tighter text-white text-center md:text-[90px] absolute inset-x-0 mx-auto flex justify-center items-center w-full ultra-sharp"
                  >
                    مرحبا...!
                  </motion.h1>
                )}
                {greetingStep === 1 && (
                  <motion.h1
                    key="hello"
                    dir="ltr"
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -30 }}
                    transition={{ duration: 1.2, ease: smoothEase }}
                    className="text-[40px] sm:text-[50px] leading-none font-black tracking-tighter text-white text-center md:text-[90px] absolute inset-x-0 mx-auto flex justify-center items-center w-full ultra-sharp"
                  >
                    Hello...!
                  </motion.h1>
                )}
                {greetingStep === 2 && (
                  <motion.h1
                    key="nofri"
                    dir="ltr"
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -30 }}
                    transition={{ duration: 1.2, ease: smoothEase }}
                    className="text-[40px] sm:text-[50px] leading-none font-black tracking-tighter text-white text-center md:text-[90px] absolute inset-x-0 mx-auto flex justify-center items-center w-full ultra-sharp"
                  >
                    ⲛⲟϥⲣⲓ...!
                  </motion.h1>
                )}
              </AnimatePresence>
            </div>

            {/* الزرار - بعيد عن الكلام وتحت في مكان مريح */}
            <div className="w-full px-8 max-w-md flex flex-col items-center">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 1.2, delay: 0.5, ease: smoothEase }}
                className="w-full flex flex-col items-center"
              >
                <p className="text-white/50 text-base sm:text-xl font-medium mb-4 sm:mb-8 tracking-wide text-center">
                  كنيسة الشهيد العظيم مارمينا بطنطا
                </p>
                {/* Desktop Button - Solid White */}
                <button 
                  onClick={() => setShowLoginForm(true)}
                  className="hidden md:flex w-full max-w-[280px] mx-auto h-16 px-12 bg-white text-black text-xl font-bold rounded-2xl shadow-lg transition-all hover:bg-gray-100 active:scale-95 items-center justify-center gap-2 group"
                >
                  {language === 'ar' ? 'ابدأ' : 'Start'}
                  <ChevronRight className={`w-6 h-6 transition-transform ${language === 'ar' ? 'group-hover:-translate-x-1 rotate-180' : 'group-hover:translate-x-1'}`} />
                </button>

                {/* Mobile Button - Solid White */}
                <button 
                  onClick={() => setShowLoginForm(true)}
                  className="flex md:hidden w-full max-w-[280px] mx-auto h-14 px-12 bg-white text-black text-lg font-bold rounded-2xl shadow-lg transition-all active:bg-gray-100 active:scale-95 items-center justify-center gap-2 group"
                >
                  {language === 'ar' ? 'دخول' : 'Enter'}
                  <ChevronRight className={`w-5 h-5 transition-transform ${language === 'ar' ? 'group-active:-translate-x-1 rotate-180' : 'group-active:translate-x-1'}`} />
                </button>
              </motion.div>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            key="login-form"
            initial={performance.reduceAnimations ? { opacity: 1 } : { opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={performance.reduceAnimations ? { opacity: 0 } : { opacity: 0, scale: 1.05 }}
            transition={{ duration: 0.4, ease: "easeInOut" }}
            className="z-10 w-full max-w-[400px] mx-auto flex flex-col items-center justify-center py-8"
          >
            <div className="w-full bg-white/10 backdrop-blur-lg border border-white/20 rounded-[2rem] p-6 sm:p-8 shadow-2xl flex flex-col items-center transform-gpu">
              
              {/* زر الرجوع */}
              <div className="w-full flex justify-start mb-6">
                <button 
                  onClick={() => setShowLoginForm(false)}
                  className="text-white/50 hover:text-white transition-colors flex items-center gap-1 text-sm font-medium"
                >
                  <ArrowRight className={`w-4 h-4 ${language === 'ar' ? '' : 'rotate-180'}`} />
                  {language === 'ar' ? 'رجوع' : 'Back'}
                </button>
              </div>

              {/* اللوجو المصغر */}
              <div className="w-20 h-20 mb-6 bg-white/10 backdrop-blur-lg rounded-[1.5rem] border border-white/20 p-1 shadow-xl overflow-hidden flex items-center justify-center shrink-0 transform-gpu">
                 <img 
                  src="https://upload.wikimedia.org/wikipedia/commons/thumb/f/f9/StMina.jpg/500px-StMina.jpg" 
                  alt="St. Mina Logo" 
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover object-[50%_15%] rounded-[1.25rem]"
                />
              </div>

              <h2 className="text-2xl font-bold text-white mb-6 text-center">
                {language === 'ar' ? 'تسجيل الدخول' : 'Login'}
              </h2>

              <form onSubmit={handleSubmit} className="w-full flex flex-col gap-4">
                {/* ID Field */}
                <div className="relative">
                  <input
                    type="text"
                    value={id}
                    onChange={(e) => setId(e.target.value)}
                    className={`w-full h-14 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl text-white focus:outline-none focus:border-white/40 focus:bg-white/15 transition-all font-medium text-lg placeholder:text-white/40 ${language === 'ar' ? 'pr-5 pl-12 text-right' : 'pl-5 pr-12 text-left'}`}
                    placeholder={language === 'ar' ? 'كود التعريف' : 'Identification Code'}
                    dir={language === 'ar' ? 'rtl' : 'ltr'}
                  />
                  <div className={`absolute top-1/2 -translate-y-1/2 ${language === 'ar' ? 'left-5' : 'right-5'} text-white/50`}>
                    <User size={20} />
                  </div>
                </div>

                {error && (
                  <motion.div 
                    initial={performance.reduceAnimations ? { opacity: 1 } : { opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-red-400 text-sm font-medium bg-red-500/10 p-3 rounded-xl text-center border border-red-500/20"
                  >
                    {error}
                  </motion.div>
                )}

                {/* زرار الـ Login */}
                <button 
                  type="submit"
                  disabled={loading}
                  className={`group relative w-full h-14 bg-white text-black font-bold rounded-2xl flex items-center justify-center gap-2 transition-all active:scale-95 hover:bg-white/90 text-lg mt-2 ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
                >
                  {loading ? (
                    <div className="w-6 h-6 border-2 border-black/20 border-t-black rounded-full animate-spin" />
                  ) : (
                    <>
                      {language === 'ar' ? 'دخول' : 'Enter'}
                      <ChevronRight className={`w-5 h-5 transition-transform ${language === 'ar' ? 'group-hover:-translate-x-1 rotate-180' : 'group-hover:translate-x-1'}`} />
                    </>
                  )}
                </button>
              </form>

              {/* Options Bar */}
              <div className="flex items-center justify-between text-sm w-full mt-6 px-1">
                <label className="flex items-center gap-2 cursor-pointer group">
                  <div className={`w-4 h-4 rounded-sm border flex items-center justify-center transition-colors ${rememberMe ? 'bg-white border-white' : 'border-white/30 group-hover:border-white/50'}`}>
                    {rememberMe && <svg className="w-3 h-3 text-black" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" /></svg>}
                  </div>
                  <span className="text-white/70 font-medium select-none hover:text-white transition-colors">
                    {language === 'ar' ? 'تذكرني' : 'Remember Me'}
                  </span>
                  <input 
                    type="checkbox" 
                    className="hidden" 
                    checked={rememberMe}
                    onChange={() => setRememberMe(!rememberMe)}
                  />
                </label>
                
                <button
                  type="button"
                  onClick={() => setShowContact(!showContact)}
                  className="text-white/70 hover:text-white font-medium transition-colors"
                >
                  {language === 'ar' ? 'نسيت الكود؟' : 'Forgot Code?'}
                </button>
              </div>

              {/* Contact Box */}
              <AnimatePresence>
                {showContact && (
                  <motion.div 
                    initial={performance.reduceAnimations ? { opacity: 0 } : { opacity: 0, height: 0, marginTop: 0 }}
                    animate={performance.reduceAnimations ? { opacity: 1 } : { opacity: 1, height: 'auto', marginTop: 16 }}
                    exit={performance.reduceAnimations ? { opacity: 0 } : { opacity: 0, height: 0, marginTop: 0 }}
                    className="overflow-hidden w-full"
                  >
                    <a 
                      href="https://wa.me/201234567890" 
                      target="_blank" 
                      rel="noopener noreferrer"
                      className="w-full h-14 bg-white/5 border border-white/10 rounded-2xl px-5 text-white flex items-center justify-between transition-all hover:bg-white/10 hover:border-white/30"
                    >
                      <span className="font-medium text-sm sm:text-base">
                        {language === 'ar' ? 'تواصل مع أحد الخدام 🤍' : 'Contact a Servant 🤍'}
                      </span>
                      <MessageCircle size={20} className="text-white/70" />
                    </a>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            
            {/* جملة بسيطة تحت */}
            <p className="mt-8 text-white/30 text-xs sm:text-sm font-medium text-center">
              {language === 'ar' ? 'كنيسة الشهيد العظيم مارمينا بطنطا' : 'St. Mina Church in Tanta'}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
