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
  available: 'Open to collaborations',
  heroTag: { before: 'Building', em: 'intelligent', after: 'systems, model to metal.' },
  manifesto:
    'I build intelligent systems end to end: AI agents that reason, tutor and respond to incidents, and low-latency C++ engines engineered for speed. I care about the hard parts: making models useful for real people and making systems fast and correct. These days that includes embedded software at KONE.',
  stats: [
    { n: 4, suffix: '', label: 'Featured projects' },
    { n: 8, suffix: '+', label: 'Languages & frameworks' },
    { n: 2, suffix: '', label: 'Systems in active development' },
  ],
  marquee: ['AI Agents', 'Embedded Systems', 'LLMs & RAG', 'Reinforcement Learning', 'C++20', 'Low-latency Systems', 'Multimodal AI', 'AIOps'],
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
  caseStudy?: CaseStudy
}

/**
 * The "under the hood" section of a project page. Numbers come only from the
 * project's own README (cite it in `source`); leave `numbers` and `tradeoffs` out
 * when there are none.
 */
export type CaseStudy = {
  numbers?: { value: string; label: string; note?: string }[]
  flow: { step: string; detail: string }[]
  tradeoffs?: string[]
  source?: string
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
      { value: '99.3%', label: 'Root cause ranked #1' },
      { value: '63ms', label: 'Median time to ticket, no LLM' },
      { value: '0', label: 'Out-of-policy actions in 20,000 fuzzed proposals' },
    ],
    palette: ['#00c2ff', '#2b5cff'],
    link: 'https://github.com/GeorgeTheSmart/Clearpath',
    caseStudy: {
      numbers: [
        { value: '99.3%', label: 'Root cause ranked #1 by graph RCA', note: 'most-alerting baseline 55.0%' },
        { value: '100%', label: 'Root service detected within 10 min at 3 pages/day', note: 'static rules 55.3%' },
        { value: '92.3%', label: 'Fault type correct, localizer + RAG', note: 'alert-name retrieval 24.3%' },
        { value: '87.0%', label: 'Fault type correct, full system with a 7B open LLM', note: 'hallucinated evidence 1.7%' },
        { value: '0.00%', label: 'PII leak rate after redaction', note: 'of 6,580 checks' },
        { value: '63 ms', label: 'Median pipeline time to ticket', note: 'without the LLM' },
      ],
      flow: [
        { step: 'Alerts', detail: 'Prometheus SLO burn-rate and symptom rules fire through Alertmanager' },
        { step: 'Correlate', detail: 'A streaming Go correlator dedupes and groups the alert storm by time and topology' },
        { step: 'Localize', detail: 'Graph root-cause ranking over the mesh call graph (personalised PageRank)' },
        { step: 'Diagnose', detail: 'Runbook retrieval (BM25 + dense) and a typed diagnosis with every evidence ID verified' },
        { step: 'Approve', detail: 'A ServiceNow ticket waits for a human; nothing runs without approval' },
        { step: 'Remediate', detail: 'One allow-listed, reversible action, recorded in a hash-chained audit log' },
      ],
      tradeoffs: [
        'The incidents are simulated, and the simulator and the methods share an author, so the accuracies are upper bounds for this fault model, not production numbers.',
        'The LLM does not beat the deterministic path: localizer plus runbook gets 99% root cause on the same incidents. The LLM adds a written explanation, not accuracy.',
        'A simple "downstream-most anomalous service" heuristic matches PageRank on clean data; PageRank only pulls ahead slightly under perturbation.',
        'The red-team sets were written by the same person as the injection filter, so the real safety bound is structural: human approval plus an allow-list.',
      ],
      source: 'https://github.com/GeorgeTheSmart/Clearpath#readme',
    },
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
    caseStudy: {
      numbers: [
        { value: '27.1M', label: 'Messages/s, core order book', note: '2.8x a std::map-based book' },
        { value: '11.0M', label: 'Messages/s, NSE exchange with 50 symbols', note: 'p50 91 ns, every order type' },
        { value: '0.51 µs', label: 'Wire-to-report round trip, p50', note: 'threaded pipeline at 1M msgs/s' },
        { value: '0', label: 'Heap allocations across 2,000,000 messages', note: 'instrumented operator new' },
        { value: '40.3 ms', label: 'Crash recovery after kill -9', note: 'identical replayed event stream' },
        { value: '69', label: 'Tests, with differential fuzzing and sanitizers', note: 'ASan, UBSan, TSan' },
      ],
      flow: [
        { step: 'Gateway', detail: 'TCP order entry on epoll; enforces order-id uniqueness across shards' },
        { step: 'Rings', detail: 'Lock-free SPSC ring buffers feed each shard' },
        { step: 'Journal', detail: 'Each batch is appended to an mmap write-ahead journal and committed before matching' },
        { step: 'Match', detail: 'A pinned single-writer thread per shard runs the price-time book and NSE rules' },
        { step: 'Market data', detail: 'Sequenced UDP multicast with 5-level depth, gap detection and A/B line arbitration' },
      ],
      tradeoffs: [
        'Mapping sequential order IDs straight to slots roughly doubled throughput by keeping the live set in cache, but client-chosen IDs could collide, so the hash policy is a template parameter and both are fuzz-tested.',
        'NSE price bands make a flat price array exact and small (about 600 KB per symbol), so it beats a tree here rather than just being faster.',
        'On a 2-vCPU VM the threaded pipeline is slower than single-threaded replay: threading buys isolation of the matcher from I/O, not raw throughput.',
        'Tail latency above p99.9 on the VM measures the hypervisor, not the engine; isolated bare-metal cores are needed to see the real tail.',
      ],
      source: 'https://github.com/GeorgeTheSmart/Meridian#readme',
    },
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
    link: 'https://github.com/GeorgeTheSmart/EduVision',
    caseStudy: {
      flow: [
        { step: 'Capture', detail: 'Printed pages, slides and images' },
        { step: 'Extract', detail: 'OCR and computer vision pull out the text and content' },
        { step: 'Understand', detail: 'NLP and generative AI summarise the material' },
        { step: 'Assess', detail: 'Quizzes check what the student has understood' },
        { step: 'Tutor', detail: 'Adaptive, personalised tutoring for each student' },
      ],
    },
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
    caseStudy: {
      flow: [
        { step: 'Profile', detail: 'Agents keep a dynamic profile of how the student learns' },
        { step: 'Evaluate', detail: 'They assess the student\u2019s current understanding' },
        { step: 'Decide', detail: 'An RL policy over an MDP picks the next teaching intervention' },
        { step: 'Explain', detail: 'RAG grounds the explanation in the course material' },
        { step: 'Adapt', detail: 'The strategy updates as the student progresses' },
      ],
    },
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

// ─────────────────────────────────────────────────────────────
//  The story. The home page reads as three chapters, "model to metal",
//  and every project opens into its own short story with a playable demo.
// ─────────────────────────────────────────────────────────────

export type ArcId = 'model' | 'agent' | 'metal'

export const arcs: { id: ArcId; numeral: string; title: string; kicker: string; body: string; palette: [string, string]; projects: string[] }[] = [
  {
    id: 'model',
    numeral: 'I',
    title: 'The Model',
    kicker: 'Where it starts: making AI useful to one real person',
    body: 'A model is only as good as the person it helps. My first chapter is about learning itself: reading a page for a student who cannot see it, and tutoring that changes its approach when a student is stuck.',
    palette: ['#00c2a8', '#c6ff4a'],
    projects: ['eduvision', 'rlt'],
  },
  {
    id: 'agent',
    numeral: 'II',
    title: 'The Agent',
    kicker: 'Then: letting the model act, safely',
    body: 'Answering is easy. Acting is harder. The second chapter gives a model a job with real stakes, keeping production systems healthy, and the guardrails it needs to do that job without making things worse.',
    palette: ['#00c2ff', '#2b5cff'],
    projects: ['clearpath'],
  },
  {
    id: 'metal',
    numeral: 'III',
    title: 'The Engine',
    kicker: 'And down to where every nanosecond counts',
    body: 'Underneath every intelligent system is code that has to be fast and correct. The last chapter goes all the way down: a stock exchange engine with no allocations, no locks and no excuses on its hot path.',
    palette: ['#ff5a1f', '#ffd24a'],
    projects: ['meridian'],
  },
]

export type DemoKind = 'ocr' | 'tutor' | 'incident' | 'orderbook'

export type Story = {
  demo: DemoKind
  demoTitle: string
  demoHint: string
  chapters: { kicker: string; title: string; body: string }[]
}

export const stories: Record<string, Story> = {
  eduvision: {
    demo: 'ocr',
    demoTitle: 'Scan a page',
    demoHint: 'Pick a page, scan it, then listen to it or take the quiz, the way EduVision helps a student who cannot read the printed page.',
    chapters: [
      { kicker: 'The problem', title: 'Most learning is locked in print', body: 'Textbooks, slides and worksheets are made for eyes. For a visually impaired student, every page is a wall until someone reads it out loud.' },
      { kicker: 'The idea', title: 'Let the page speak for itself', body: 'If a model can read the page, it can do more than read it aloud: it can summarise it, check understanding and adapt to how each student learns.' },
      { kicker: 'The build', title: 'OCR in, understanding out', body: 'Computer vision and OCR pull the text off the page. Transformer models turn it into summaries and quizzes, and an adaptive tutor decides what comes next.' },
    ],
  },
  rlt: {
    demo: 'tutor',
    demoTitle: 'Be the student',
    demoHint: 'Answer a few questions. Watch the tutor learn which teaching strategy works for you and change its approach.',
    chapters: [
      { kicker: 'The problem', title: 'Every student gets the same tutor', body: 'Most AI tutors answer questions well, but they never learn how you learn. Stuck students get the same explanation again, just louder.' },
      { kicker: 'The idea', title: 'Teaching as a decision problem', body: 'Treat tutoring as a Markov Decision Process: the state is what the student knows, the actions are teaching moves, and the reward is real progress.' },
      { kicker: 'The build', title: 'Agents that learn to teach', body: 'Multiple LLM agents keep a live student profile, check understanding and use reinforcement learning to pick the next intervention, with RAG keeping explanations grounded.' },
    ],
  },
  clearpath: {
    demo: 'incident',
    demoTitle: 'Break production',
    demoHint: 'Inject an incident into a simulated cluster and watch the agent triage it, gather context and propose a fix that stays inside its guardrails.',
    chapters: [
      { kicker: 'The problem', title: '3 a.m., a page, and no context', body: 'When an alert fires, the first minutes go to reading dashboards, logs and runbooks before anyone can even start fixing the problem.' },
      { kicker: 'The idea', title: 'An agent that does the first 10 minutes', body: 'Give an AI agent the boring, urgent part: correlate the signals, rank the severity and draft the response, so the human starts with an answer instead of a question.' },
      { kicker: 'The build', title: 'Measured and guard-railed', body: 'Clearpath correlates alerts on Kubernetes, tests itself against chaos experiments and is evaluated with open-source LLMs. Every action it proposes has to pass guardrails first.' },
    ],
  },
  meridian: {
    demo: 'orderbook',
    demoTitle: 'Trade against the engine',
    demoHint: 'Fly into the chip, then place buy and sell orders and watch them match in real time.',
    chapters: [
      { kicker: 'The problem', title: 'An exchange cannot hesitate', body: 'Matching buyers and sellers has to be fast, deterministic and correct under heavy load. One stray allocation or lock on the hot path is a latency spike.' },
      { kicker: 'The idea', title: 'Build the exchange side, not the broker', body: 'A broker routes your order. The exchange matches it. Meridian is that exchange-side engine, built to NSE’s published rules, from the pre-open auction to the close.' },
      { kicker: 'The build', title: 'Zero allocations, one writer', body: 'A pinned single-writer matching thread fed by lock-free rings, a write-ahead journal for crash recovery and sharding by instrument. It runs about 27M messages a second.' },
    ],
  },
}
