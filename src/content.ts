// ─────────────────────────────────────────────────────────────
//  Edit this file to update the portfolio.
//  Everything on the site (text, projects, links) reads from here.
// ─────────────────────────────────────────────────────────────

export const site = {
  firstName: 'George',
  lastName: '', // optional second hero line, e.g. your surname
  logoSuffix: 'dev', // italic word after your name in the nav
  role: 'AI Engineer & Systems Developer',
  location: 'Chennai, India. Working worldwide',
  timezone: 'Asia/Kolkata', // IANA zone for the footer clock
  email: 'a.georgethesmart@gmail.com',
  available: 'Embedded SWE Intern @ KONE since Sep 2026',
  heroTag: { before: 'Building', em: 'intelligent', after: 'systems, model to metal.' },
  manifesto:
    'Embedded Software Engineer Intern at KONE. I build intelligent systems end to end: AI agents that reason, tutor and respond to incidents, and low-latency C++ engines engineered for speed. I care about the hard parts: making models useful for real people and making systems fast and correct.',
  stats: [
    { n: 4, suffix: '', label: 'Featured projects' },
    { n: 8, suffix: '+', label: 'Languages & frameworks' },
    { n: 2, suffix: '', label: 'Systems in active development' },
  ],
  marquee: ['Embedded @ KONE', 'AI Agents', 'LLMs & RAG', 'Reinforcement Learning', 'C++20', 'Low-latency Systems', 'Multimodal AI', 'AIOps'],
  socials: [
    { label: 'GitHub', href: 'https://github.com/GeorgeTheSmart' },
    { label: 'LinkedIn', href: 'https://www.linkedin.com/in/george-a-a2b664291/' },
    { label: 'Email', href: 'mailto:a.georgethesmart@gmail.com' },
  ],
}

export const fullName = [site.firstName, site.lastName].filter(Boolean).join(' ')

export type Project = {
  slug: string
  title: string
  client: string
  year: string
  status: string
  role: string
  tags: string[]
  summary: string
  challenge: string
  solution: string
  features: string[]
  stats: { value: string; label: string }[]
  // two colors used to render the project's cover + tint the 3D scene
  palette: [string, string]
  link?: string
}

export const projects: Project[] = [
  {
    slug: 'clearpath',
    title: 'Clearpath',
    client: 'AIOps · DevOps',
    year: '2026',
    status: 'In development',
    role: 'Design · AI engineering · Platform',
    tags: ['AI Agents', 'LLMs', 'AIOps', 'Cloud'],
    summary: 'An AI agent that triages and responds to IT incidents on a self-service cloud platform.',
    challenge:
      'When an incident fires, engineers lose critical minutes gathering context, reading alerts, logs and runbooks before they can even start fixing anything.',
    solution:
      'Clearpath (formerly OpsPilot) is an agent that picks up incidents, gathers the surrounding signals, classifies severity and proposes or executes the next response steps, all inside a self-service cloud platform.',
    features: [
      'Automated incident intake and triage',
      'Context gathering from alerts, logs and runbooks',
      'Severity classification and suggested remediation',
      'Self-service workflows on a cloud platform',
    ],
    stats: [
      { value: 'Agent', label: 'Autonomous triage loop' },
      { value: 'AIOps', label: 'Incident response' },
      { value: 'WIP', label: 'Actively being built' },
    ],
    palette: ['#00c2ff', '#2b5cff'],
    link: 'https://github.com/GeorgeTheSmart',
  },
  {
    slug: 'meridian',
    title: 'Meridian',
    client: 'Matching Engine · Low-latency systems',
    year: '2026',
    status: 'In development',
    role: 'Systems engineering',
    tags: ['C++20', 'HFT', 'Order Book', 'Matching Engine'],
    summary: 'An NSE-style stock exchange matching engine in C++20, handling ~27M messages/s with zero allocations on the hot path.',
    challenge:
      'Exchange-grade matching has to be fast, deterministic and correct under heavy order flow. Every allocation and branch on the hot path matters.',
    solution:
      'Meridian (formerly Apex-LOB) is the exchange side of the market, built to NSE’s published rules: a pinned single-writer matching thread fed by lock-free rings, a write-ahead journal for crash recovery, sharding by instrument, and a TCP/UDP network edge. It is verified by differential fuzzing and sanitizers.',
    features: [
      'Price-time priority book with LIMIT / MARKET / SL / SL-M, icebergs and self-trade prevention',
      'Zero heap allocations, no locks, no syscalls on the hot path (lock-free SPSC rings)',
      'Write-ahead journal, snapshots and crash recovery with an identical replayed event stream',
      'Sharded by instrument, TCP order gateway and UDP multicast market data with A/B arbitration',
    ],
    stats: [
      { value: '27M', label: 'Messages/s, core order book' },
      { value: '0', label: 'Heap allocations on the hot path' },
      { value: '69', label: 'Tests, fuzzing & sanitizers' },
    ],
    palette: ['#ff5a1f', '#ffd24a'],
    link: 'https://github.com/GeorgeTheSmart/Meridian',
  },
  {
    slug: 'eduvision',
    title: 'EduVision',
    client: 'Accessibility · EdTech',
    year: '2025',
    status: 'Completed',
    role: 'AI / ML engineering',
    tags: ['PyTorch', 'Transformers', 'OCR', 'Multimodal AI'],
    summary: 'A multimodal AI learning assistant that helps visually impaired students access educational content.',
    challenge:
      'Most learning material is locked in printed pages, slides and images, formats that visually impaired students cannot easily access on their own.',
    solution:
      'EduVision combines OCR and computer vision to extract content, then uses NLP and generative AI to summarise it, build quizzes and tutor each student adaptively.',
    features: [
      'Extracts educational content using OCR',
      'Generates summaries of learning materials',
      'Creates quizzes and learning assessments',
      'Provides adaptive, personalised tutoring',
    ],
    stats: [
      { value: 'OCR', label: 'Computer vision pipeline' },
      { value: 'GenAI', label: 'Summaries & quizzes' },
      { value: 'Built', label: 'Completed project' },
    ],
    palette: ['#00c2a8', '#c6ff4a'],
    link: 'https://github.com/GeorgeTheSmart',
  },
  {
    slug: 'rlt',
    title: 'RL Tutor',
    client: 'Reinforced-LLM Tutor · Research',
    year: '2025',
    status: 'Prototype / Framework',
    role: 'AI research · Multi-agent systems',
    tags: ['LLMs', 'RAG', 'Reinforcement Learning', 'MDPs'],
    summary: 'A multi-agent tutoring framework that uses reinforcement learning to personalise how it teaches.',
    challenge:
      'LLM tutors answer questions, but they don’t learn how a specific student learns, so every student gets the same teaching strategy.',
    solution:
      'Reinforced-LLM Tutor models tutoring as a Markov Decision Process: agents maintain a dynamic student profile, evaluate understanding and use reinforcement learning to choose the next teaching intervention, grounded by RAG.',
    features: [
      'Maintains a dynamic student learning profile',
      'Evaluates student understanding',
      'Selects appropriate teaching interventions',
      'Adapts strategy as the student progresses',
    ],
    stats: [
      { value: 'Multi', label: 'Agent architecture' },
      { value: 'MDP', label: 'RL-driven teaching policy' },
      { value: 'RAG', label: 'Grounded explanations' },
    ],
    palette: ['#ff2e88', '#7a5cff'],
    link: 'https://github.com/GeorgeTheSmart',
  },
]

export const capabilities = [
  {
    title: 'AI & Machine Learning',
    items: ['PyTorch · Transformers', 'LLMs · RAG · Agents', 'Reinforcement Learning', 'OCR · Computer Vision'],
  },
  {
    title: 'Systems',
    items: ['C++20 · C', 'Low-latency design', 'Order books & matching', 'AIOps · DevOps'],
  },
  {
    title: 'Web & Mobile',
    items: ['Python', 'React · React Native', 'JavaScript', 'HTML · CSS'],
  },
]

export const process = [
  { n: '01', title: 'Understand', text: 'Start from the real problem (the user, the constraint, the failure mode) before touching a model or a line of code.' },
  { n: '02', title: 'Prototype', text: 'Build the smallest working version fast, measure it, and let the results decide the architecture.' },
  { n: '03', title: 'Engineer', text: 'Harden it: clean abstractions, tests, and performance work where it actually matters.' },
  { n: '04', title: 'Ship', text: 'Deploy, observe, iterate. A system isn’t done until people are using it.' },
]

// Leave empty to hide the awards list.
export const awards: { name: string; detail: string }[] = []
