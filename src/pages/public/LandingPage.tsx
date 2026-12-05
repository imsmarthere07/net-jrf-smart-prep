import React from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BookOpen,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#18243D]">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-[#18243D]/95 backdrop-blur text-white border-b border-white/10">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#C7A45A]/20 border border-[#C7A45A]/60 flex items-center justify-center text-[#C7A45A] font-heading font-bold text-sm">
              NJ
            </div>
            <div>
              <span className="font-heading font-semibold text-sm sm:text-base tracking-wide">
                NET/JRF SMART ACADEMY
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              to="/app/ai-teacher"
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-medium bg-white/10 hover:bg-white/20 text-white transition-colors"
            >
              AI Teacher
            </Link>
            <Link
              to="/app"
              className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-[#C7A45A] hover:bg-[#b8944a] text-[#18243D] transition-colors"
            >
              Open Dashboard
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-[#18243D] via-[#0A1F44] to-[#18243D] text-white py-14 sm:py-20 px-4">
        <div className="max-w-5xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#E9E3F7]/15 border border-[#E9E3F7]/30 text-[#E9E3F7] text-xs font-medium">
            <Sparkles className="w-3.5 h-3.5 text-[#C7A45A]" />
            <span>Your Personal AI-Powered NET/JRF Preparation System</span>
          </div>
          <h1 className="font-heading text-3xl sm:text-5xl font-bold leading-tight">
            UGC NET/JRF तैयारी का{' '}
            <span className="text-[#C7A45A]">स्मार्ट और सटीक</span> मंच
          </h1>
          <p className="text-sm sm:text-base text-[#E9E3F7]/90 max-w-2xl mx-auto leading-relaxed">
            पेपर 1 (सामान्य शिक्षण एवं शोध अभिवृत्ति) और पेपर 2 (राजनीति विज्ञान — विषय कोड 002) के लिए
            द्विभाषी (हिंदी + अंग्रेज़ी) अवधारणात्मक नोट्स, NTA-पैटर्न मॉक टेस्ट, रीयल-टाइम प्रदर्शन विश्लेषण और आपका निजी AI गुरु।
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/app"
              className="px-6 py-3 rounded-xl bg-[#C7A45A] hover:bg-[#b8944a] text-[#18243D] font-semibold text-sm shadow-lg transition-colors"
            >
              Start Preparation Now (सीधे शुरू करें)
            </Link>
            <a
              href="#features"
              className="px-6 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-medium text-sm border border-white/20 transition-colors"
            >
              Explore Curriculum
            </a>
          </div>
        </div>
      </section>

      {/* Paper 1 & Paper 2 Overview */}
      <section id="features" className="max-w-6xl mx-auto px-4 py-12 sm:py-16 space-y-12">
        <div className="grid md:grid-cols-2 gap-6">
          <div className="card-premium p-6 space-y-3 border-t-4 border-t-[#00AEEF]">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-[#00AEEF]/10 text-[#0A1F44] text-xs font-semibold">
                Paper 1 • 50 Questions • 100 Marks
              </span>
              <BookOpen className="w-5 h-5 text-[#00AEEF]" />
            </div>
            <h2 className="font-heading text-xl font-bold">
              पेपर 1: शिक्षण एवं शोध अभिवृत्ति (General Paper)
            </h2>
            <p className="text-sm text-[#18243D]/75 leading-relaxed">
              सभी 10 इकाइयाँ—शिक्षण, अनुसंधान, बोध (गद्यांश), संप्रेषण, गणितीय तर्क, युक्तियुक्त तर्क (भारतीय व पाश्चात्य), आँकड़ा व्याख्या (DI), ICT, पर्यावरण और उच्च शिक्षा प्रणाली।
            </p>
          </div>

          <div className="card-premium p-6 space-y-3 border-t-4 border-t-[#C7A45A]">
            <div className="flex items-center justify-between">
              <span className="px-3 py-1 rounded-full bg-[#E9E3F7] text-[#18243D] text-xs font-semibold">
                Paper 2 • 100 Questions • 200 Marks
              </span>
              <Award className="w-5 h-5 text-[#C7A45A]" />
            </div>
            <h2 className="font-heading text-xl font-bold">
              पेपर 2: राजनीति विज्ञान (Political Science — Code 002)
            </h2>
            <p className="text-sm text-[#18243D]/75 leading-relaxed">
              राजनीतिक सिद्धांत, पाश्चात्य व भारतीय राजनीतिक चिंतन, तुलनात्मक राजनीति, अंतर्राष्ट्रीय संबंध, भारत की विदेश नीति, भारतीय संविधान व प्रक्रियाएँ, लोक प्रशासन एवं सुशासन।
            </p>
          </div>
        </div>

        {/* Core Platform Capabilities */}
        <div className="grid sm:grid-cols-3 gap-5">
          <div className="card-premium p-5 space-y-2.5">
            <ClipboardCheck className="w-6 h-6 text-[#0A1F44]" />
            <h3 className="font-heading font-semibold text-base">NTA-Pattern Exam Engine</h3>
            <p className="text-xs text-[#18243D]/75 leading-relaxed">
              180 मिनट का टाइमर, 5 प्रश्न स्थितियाँ, प्रति-प्रश्न सक्रिय समय ट्रैकिंग, ऑफ़लाइन उत्तर सुरक्षा और पेपर 1 / पेपर 2 / संयुक्त टेस्ट मोड।
            </p>
          </div>
          <div className="card-premium p-5 space-y-2.5">
            <Bot className="w-6 h-6 text-[#00AEEF]" />
            <h3 className="font-heading font-semibold text-base">AI Personal Teacher</h3>
            <p className="text-xs text-[#18243D]/75 leading-relaxed">
              सरल हिंदी, Hinglish और अंग्रेज़ी शब्दावली में अवधारणाओं की व्याख्या, MCQ विश्लेषण और 7-दिवसीय पुनरावृत्ति योजना।
            </p>
          </div>
          <div className="card-premium p-5 space-y-2.5">
            <ShieldCheck className="w-6 h-6 text-[#C7A45A]" />
            <h3 className="font-heading font-semibold text-base">Private & Ethical Design</h3>
            <p className="text-xs text-[#18243D]/75 leading-relaxed">
              प्रत्येक विद्यार्थी का निजी डेटा पूर्णतः सुरक्षित, पारदर्शी परीक्षा निगरानी नीति और मोबाइल Chrome PWA के लिए अनुकूलित।
            </p>
          </div>
        </div>

        <div className="card-premium p-6 bg-[#E9E3F7]/40 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <CheckCircle2 className="w-5 h-5 text-[#0A1F44] shrink-0 mt-0.5" />
            <div className="text-sm">
              <strong>UGC NET/JRF – MCQ Based Test 1 उपलब्ध है:</strong> 150 सत्यापित प्रश्न (300 अंक, बिना नकारात्मक अंकन) और विस्तृत उत्तर कुंजी।
            </div>
          </div>
          <Link
            to="/app/tests"
            className="shrink-0 px-5 py-2.5 rounded-xl bg-[#18243D] text-white text-xs font-semibold hover:bg-[#0A1F44]"
          >
            Attempt Test 1
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#18243D] text-white/80 py-8 px-4 mt-12">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div>
            © {new Date().getFullYear()} NET/JRF Smart Academy • Contact: support@netjrf.academy
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Link to="/privacy" className="hover:text-white underline">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-white underline">
              Terms & Conditions
            </Link>
            <Link to="/login" className="hover:text-white underline">
              Student Login
            </Link>
            <Link to="/admin/login" className="text-[#C7A45A] hover:text-white underline font-semibold">
              Owner Admin Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
};
