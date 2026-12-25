# WagaQuote Documentation

**WagaQuote** is an AI-powered construction materials quoting and supplier-discovery platform built for **DevFest Addis 2026 (Challenge 04: AI Products and Business Agents)**.

Buyers describe materials in **English, Amharic (`አማርኛ`), mixed text, voice, or photo** — and receive verified prices, interactive multi-pin maps, delivery-included totals, and spell-corrected quote broadcasts directly to registered Addis Ababa suppliers.

## Documentation Index

| Document | Contents |
| --- | --- |
| [ai-guide.md](./ai-guide.md) | Detailed guide to everything the AI does, pipeline diagram, guardrails, BOM calculator, and eval harness |
| [architecture.md](./architecture.md) | System overview, core invariants, tech stack, repo layout, data model, and Mermaid request flow |
| [features.md](./features.md) | Complete list of built AI, buyer, shop owner, security, billing, and UI features |
| [api-reference.md](./api-reference.md) | Backend REST API endpoints by module with auth requirements |
| [setup-and-run.md](./setup-and-run.md) | Environment setup, Neon DB push & seed commands, running locally, and demo accounts |
| [submission-one-pager.md](./submission-one-pager.md) | One-page final hackathon submission summary (live links, AI examples, constraints, commercial model) |

## Core Principle

> **AI reads, corrects, and extracts. Deterministic backend code verifies prices, checks units, calculates totals, and enforces security.**

The AI never invents prices, applies unauthorized discounts, promises stock, or mixes incompatible units (`50 kg bag` ≠ `quintal (100 kg)`).
