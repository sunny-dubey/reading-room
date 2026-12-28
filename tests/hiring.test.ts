import { test } from 'node:test';
import assert from 'node:assert/strict';
import { whereFits } from '../src/lib/hiring.ts';

const cases: [string, ReturnType<typeof whereFits>][] = [
    ['Microcom | Generative AI Engineer | REMOTE (India) | Full-time', 'India'],
    ['Acme | Backend Engineer | Bengaluru | ONSITE', 'India'],
    ['Oscilar.com | Staff Engineers | REMOTE (US/Canada/Brazil/Poland/UK/India)', 'India'],
    ['Railway | Full-stack | REMOTE (Worldwide) | https://railway.com', 'Remote · worldwide'],
    ['Simple Analytics | DevOps | REMOTE (worldwide, any timezone)', 'Remote · worldwide'],
    ['MixRank (YC S11) | Software Engineers | 100% Remote (Global)', 'Remote · worldwide'],
    ['Taskdesk | Software Engineer | REMOTE (US or anywhere)', 'Remote · worldwide'],
    ['Matcha.fm | REMOTE (Worldwide: US / Canada / Europe)', 'Remote · worldwide'],
    ['ALBERT | REMOTE ALMOST ANYWHERE IN THE WORLD | Engineers', 'Remote · worldwide'],
    ['ThreatMark | Security | REMOTE(World) / Brno, Czech Republic', 'Remote · worldwide'],
    ['Acme | Engineer | Worldwide | Remote', 'Remote · worldwide'],
    ["Mastra YC'25| AI Engineer | REMOTE (AMER or EMEA time zones) | Full-time", null],
    ['Mastra | Founding AE | US Remote | Full-time', null],
    ['REX | Frankfurt, Germany | REMOTE (Germany)', null],
    ['yeet | Chicago, IL / Remote | Full-Time', null],
    ['Revieve | Senior Infrastructure Engineer | REMOTE | Full-time', null],
    ['Eleshop | PHP engineer | REMOTE (Europe, Africa, W Asia)', null],
    ['Acme | Engineer | Remote (anywhere in the US)', null],
    ['Acme | Head of Global Sales | Remote (US)', null],
    ['Acme | Engineer | London | ONSITE', null],
];
for (const [line, want] of cases) test(`${want ?? 'dropped'}: ${line}`, () => assert.equal(whereFits(line), want));
