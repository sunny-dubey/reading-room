import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isPersonalAdvice } from '../src/lib/advice.ts';

const advice = [
    'My brother took in our father — now he’s evicting my sisters from our family home. What can I do?',
    'My brother is broke. My parents are selling him their $850,000 house at a discount. Am I selfish to object?',
    'My daughter, 39, earns $115,000, lives rent-free — and has $30,000 for retirement. Is it too late to catch up?',
    'The year’s most popular Moneyist letter came from a Walmart worker in his 70s',
    'Here are the painful amounts you need to save in 2027 if you really want to be wealthy — 15% won’t cut it',
    "Here's when it may make sense to reduce your 401(k) contributions",
    'Your Home Insurance Claim Was Denied. Here’s What to Do Next.',
];
const news = [
    '‘This keeps me awake at night’: Could rogue AI agents empty my bank account and life savings?',
    '‘My son was failed by this company’: families sue over battery fires. Can we trust recalls?',
    'Banks expected to battle for business as Hong Kong mortgage refinancing registrations rise',
    'The Investing Calls I Got Right—and Wrong—and What It Means for the Year Ahead',
    'A Father, a Son and the Stick Shift That Thawed Their Icy Relationship',
    'What you need to know about the plan to save Intel',
    'Two Fed hikes, then a surprise cut? Here’s Goldman Sachs’s new 2027 playbook.',
    'France raises the retirement age again',
    'What student loan borrowers should be watching in 2027',
];
for (const t of advice) test(`advice: ${t}`, () => assert.ok(isPersonalAdvice(t)));
for (const t of news) test(`news: ${t}`, () => assert.ok(!isPersonalAdvice(t)));
