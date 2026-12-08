import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Globe, BookOpen, Users } from 'lucide-react';
import SectionHeader from '../components/common/SectionHeader.jsx';
import MandalaDivider from '../components/common/MandalaDivider.jsx';

export default function AboutPage() {
  const pillars = [
    {
      icon: BookOpen,
      title: 'Shastric Fidelity (Pramana)',
      desc: 'Every scripture, shloka, mantra, puja vidhi, and Agama treatise is curated with respect for traditional sampradayas, citing chapter, verse, Rishi, and Chandas.',
    },
    {
      icon: Globe,
      title: 'Native Four-Language Architecture',
      desc: 'Built from the ground up for English, Nepali (नेपाली), Hindi (हिन्दी), and Sanskrit (संस्कृतम्) so diaspora youth and traditional scholars share one unified home.',
    },
    {
      icon: ShieldCheck,
      title: 'Verified Acharyas & Zero Superstition',
      desc: 'Pandits, Jyotishacharyas, and Numerologists undergo credential review by our Scholarly & Admin Council, emphasizing sattvic guidance over fear-based claims.',
    },
    {
      icon: Users,
      title: 'Global Sangha & Temple Ecosystem',
      desc: 'Supports seekers, Sanskrit students, priests, astrologers, yoga practitioners, and Hindu temples across Nepal, India, and global Hindu communities.',
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
      <SectionHeader
        eyebrow="Our Sankalpa & Lineage Ethos"
        title="About VEDA DHARMA"
        subtitle="A global digital sanctuary uniting timeless Sanatana Dharma scriptures, living Vedic rituals, authentic Panchanga astronomy, and verified spiritual practitioners."
      />

      <div className="sacred-manuscript-card sacred-double-border rounded-3xl p-8 sm:p-12">
        <p lang="sa" className="text-center font-devanagari text-xl font-semibold text-maroon-900">
          आ नो भद्राः क्रतवो यन्तु विश्वतः ॥ (ऋग्वेद १.८९.१)
        </p>
        <p className="mt-2 text-center text-sm italic text-earth-600">
          “Let noble, auspicious wisdom come unto us from every direction of the universe.”
        </p>

        <p className="mt-6 text-base leading-relaxed text-earth-800">
          <strong>VEDA DHARMA</strong> was conceived to transcend fragmented blogs and commercialized
          portals by building a cohesive, scholarly, and accessible digital ecosystem for Sanatana
          Dharma. Whether a seeker wishes to study the <em>Isha Upanishad</em> word-by-word, verify
          today’s <em>Bikram Sambat Ekadashi Tithi</em>, perform morning <em>Panchopachara Puja</em>,
          responsibly understand <em>Shaiva & Shakta Agamas</em>, or book a Kashi/Pashupatinath-trained
          Acharya for a family <em>Griha Pravesha</em>, Veda Dharma brings every pillar together with
          reverence and modern clarity.
        </p>
      </div>

      <MandalaDivider />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        {pillars.map((p) => {
          const Icon = p.icon;
          return (
            <div key={p.title} className="sacred-manuscript-card rounded-2xl p-6">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-maroon-800 text-gold-400">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-sacred text-2xl font-bold text-maroon-900">{p.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-earth-600">{p.desc}</p>
            </div>
          );
        })}
      </div>

      <div className="mt-12 rounded-2xl bg-maroon-900 p-8 text-center text-ivory-50">
        <h3 className="font-sacred text-2xl font-bold text-gold-400">
          Are you a Vedic Scholar, Acharya, Pandit, or Jyotishacharya?
        </h3>
        <p className="mx-auto mt-2 max-w-2xl text-sm text-ivory-200/85">
          Join our verified global Sangha to share authentic knowledge and serve devotees worldwide.
        </p>
        <Link
          to="/register"
          className="mt-5 inline-block rounded-xl bg-saffron-500 px-6 py-3 text-sm font-semibold text-ivory-50 hover:bg-saffron-600"
        >
          Apply as a Scholar or Practitioner
        </Link>
      </div>
    </div>
  );
}
