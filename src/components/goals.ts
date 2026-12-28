// The Roadmap's areas grouped by what the reader wants to get good at (Sunny, 2026-12-28). The home page shows the
// goals marked `home`; the Roadmap shows them all. Areas are in reading order, and each is in exactly one goal
// (tests/goals.test.ts), so a new area in roadmap.yaml must be added here. Import-free for the tests.
export type Goal = { id: string; name: string; line: string; home: boolean; areas: string[] };
export const GOALS: Goal[] = [
    { id: 'goal-scale', name: 'Design systems that scale', home: true,
        line: 'From gathering requirements to designs that serve millions of people.',
        areas: ['system-design-fundamentals', 'requirements-and-design-fundamentals', 'load-balancing-and-traffic-management', 'caching', 'scalability-and-performance', 'microservices-architecture', 'system-design-patterns', 'low-level-design-lld', 'high-level-design-hld', 'real-time-systems', 'payments-and-money-systems', 'system-design-case-studies', 'system-design-tools-and-technologies', 'system-design-practice'] },
    { id: 'goal-distributed', name: 'Understand distributed systems', home: true,
        line: 'What changes when many machines must agree, and some of them fail.',
        areas: ['distributed-systems-fundamentals', 'message-queues-and-event-streaming', 'advanced-distributed-systems'] },
    { id: 'goal-agents', name: 'Build with AI agents', home: true,
        line: 'Retrieval, agents, evaluation and safety: AI features that hold up in production.',
        areas: ['ai-engineering-and-agents', 'embeddings-and-vector-search', 'retrieval-augmented-generation-rag', 'ai-agents-and-agentic-systems', 'ai-application-architecture-area', 'ai-data-engineering', 'ai-evaluation-and-observability', 'ai-security-and-safety', 'ai-reliability-and-production-engineering', 'multimodal-ai-system-design', 'ai-system-design-case-studies', 'ai-system-design-tools-and-technologies', 'build-your-own-ai-systems', 'ai-engineering-practice', 'ai-mastery-and-career-preparation'] },
    { id: 'goal-llms', name: 'Know how LLMs work', home: true,
        line: 'The maths, training, hardware and serving behind a model’s answer.',
        areas: ['ml-and-llm-foundations', 'ai-and-machine-learning-fundamentals', 'mathematics-and-computational-foundations', 'deep-learning-architecture', 'large-language-models-llms', 'llm-training-and-fine-tuning', 'llm-inference-internals', 'ai-infrastructure-and-hardware', 'model-serving-and-deployment', 'ai-caching-and-performance-optimization', 'distributed-systems-for-ai'] },
    { id: 'goal-databases', name: 'Go deep on databases', home: true,
        line: 'How data is stored, indexed and kept correct.',
        areas: ['database-fundamentals', 'storage-systems-and-file-architecture'] },
    { id: 'goal-production', name: 'Keep production up', home: true,
        line: 'Expect failure, see it early and recover fast.',
        areas: ['reliability-and-fault-tolerance', 'observability-and-monitoring', 'cloud-and-infrastructure', 'testing-and-correctness'] },
    { id: 'goal-security', name: 'Move into security', home: true,
        line: 'How systems are attacked, and how to defend them.',
        areas: ['security-in-system-design', 'cybersecurity-engineering'] },
    { id: 'goal-latency', name: 'Write microsecond code', home: true,
        line: 'Low-latency engineering, and the trading and finance it serves.',
        areas: ['hft-low-latency', 'quantitative-finance'] },
    { id: 'goal-foundations', name: 'Strengthen the foundations', home: false,
        line: 'Computing, networks, maths, engineering craft and career: useful whichever goal you pick.',
        areas: ['computer-science-fundamentals', 'networking-and-communication', 'software-engineering', 'engineering-craft-and-judgment', 'mathematics-for-engineers', 'mastery-and-career-preparation'] },
];
