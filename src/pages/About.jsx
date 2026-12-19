import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'

export default function About() {
  return (
    <div className="min-h-screen bg-gray-950">
      <section className="max-w-[1400px] mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 items-center px-4 sm:px-6 lg:px-8 py-20">
        <div>
          <h1 className="font-display text-5xl sm:text-6xl font-extrabold tracking-tight text-white">
            ABOUT US
          </h1>
          <div className="w-[70px] h-1 bg-primary-light rounded-full mt-5 mb-5" />
          <h2 className="font-display text-2xl font-medium text-primary-light mb-5">
            A Better Place to Watch Anime
          </h2>
          <p className="text-gray-400 leading-relaxed mb-4 max-w-[520px] text-[15.5px]">
            If you've ever tried to watch anime online for free, you already know how it usually goes. Three pop-ups before the player loads, a layout that hasn't changed since 2010, and a sign-up wall right when you finally find the episode you wanted. We got sick of it and built our own.
          </p>
          <p className="text-gray-400 leading-relaxed mb-6 max-w-[520px] text-[15.5px]">
            Old favorites, this season's shows, the stuff you keep meaning to start. It's all here, on a site that loads fast and gets out of your way.
          </p>
          <Link
            to="/home"
            className="inline-flex items-center gap-2.5 px-7 py-3.5 bg-primary-light hover:bg-[#7dd3fc] rounded-lg font-display font-bold text-[#04121f] transition-colors"
          >
            Explore Anime <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="collage-wrap relative rounded-md overflow-hidden h-[340px] lg:h-[420px]">
          <img
            src="/collage.jpeg"
            alt="Anime collage"
            className="collage-img w-full h-full object-cover relative z-[1]"
          />
          <div className="collage-glow absolute inset-0 z-[2] pointer-events-none rounded-md" />
          <div className="collage-sweep absolute inset-0 z-[3] pointer-events-none rounded-md" />
          <div className="collage-gradient absolute inset-0 z-[2] pointer-events-none rounded-md" />
        </div>
      </section>

      <section className="max-w-[1000px] mx-auto px-4 sm:px-6 lg:px-8 pb-24">
        <h3 className="text-2xl font-bold text-white border-l-4 border-primary pl-3.5 mb-3.5">
          What We're About
        </h3>
        <p className="text-gray-400 leading-[1.7] mb-4 text-[15.5px]">
          We're a place for people who watch anime. Catch up on new episodes, go back to the shows you love, and find something new without digging through pages of noise. Prefer subs? Dubs? Use whichever. Pick a show and press play.
        </p>
        <p className="text-gray-400 leading-[1.7] mb-6 text-[15.5px]">
          No paywall. No account needed just to look around. No chain of redirects before a link actually works.
        </p>

        <div className="h-px bg-white/10 my-12" />

        <h3 className="text-2xl font-bold text-white border-l-4 border-primary pl-3.5 mb-3.5">
          Why Trust Us
        </h3>
        <p className="text-gray-400 leading-[1.7] mb-4 text-[15.5px]">
          That's a fair question. Plenty of sites say "free anime" and mean something else. Here's where we land:
        </p>
        <ul className="space-y-2 mb-6">
          {[
            'You won\'t hit a paywall halfway through a season',
            'No pop-ups taking over the tab you\'re on',
            'Run by people who watch this stuff, not a content farm',
          ].map((point) => (
            <li key={point} className="text-gray-400 text-[15.5px] leading-relaxed flex gap-2">
              <span className="text-primary mt-1 shrink-0">&bull;</span>
              {point}
            </li>
          ))}
        </ul>

        <div className="h-px bg-white/10 my-12" />

        <h3 className="text-2xl font-bold text-white border-l-4 border-primary pl-3.5 mb-3.5">
          What You'll Find Here
        </h3>
        <ul className="space-y-2 mb-6">
          {[
            'Recommendations by genre, or by whatever you feel like tonight',
            'Word on upcoming releases and the seasonal lineup',
            'Reviews and breakdowns, new shows and old classics',
            'The occasional long write-up about a scene that stuck with us',
          ].map((text) => (
            <li key={text} className="text-gray-400 text-[15.5px] leading-relaxed flex gap-2">
              <span className="text-primary mt-1 shrink-0">&bull;</span>
              {text}
            </li>
          ))}
        </ul>

        <div className="h-px bg-white/10 my-12" />

        <h3 className="text-2xl font-bold text-white border-l-4 border-primary pl-3.5 mb-3.5">
          A Quick Note
        </h3>
        <p className="text-gray-400 leading-[1.7] text-[15.5px]">
          This started as a side project and it still is one. It keeps changing as more people use it, so if something's broken, confusing, or a show you want isn't here, tell us. Thanks for stopping by. Go make some tea, pick a series, and enjoy.
        </p>

        <div className="mt-12 text-center">
          <p className="text-gray-500 text-sm italic">Made by people who watch too much anime.</p>
        </div>
      </section>
    </div>
  )
}
