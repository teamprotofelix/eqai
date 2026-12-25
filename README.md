<p align="center">
  <img src="QAlogo.jpg" alt="Examination Quality AI Center" width="180">
</p>

<h1 align="center">Examination Quality AI Center (EQAI)</h1>

<p align="center"><strong>Advancing Examination Quality through Artificial Intelligence</strong></p>
<p align="center">Evidence · Reasoning · Human–AI Collaboration</p>
<p align="center"><a href="https://eqai.moip.ai.kr/">Visit EQAI</a> · <a href="https://eqai.moip.ai.kr/ambient-ai.html">Ambient AI</a> · <a href="#한국어-소개">한국어 소개</a></p>

## Overview

The Examination Quality AI Center (EQAI) is a public-interest research and service hub dedicated to improving the objectivity, accuracy, consistency and traceability of intellectual property examination quality.

EQAI brings together AI-assisted quality assessment, patent examination support, evidence-based reasoning, examination case management, research demonstrations and educational tools. Its goal is to reduce repetitive work and help examination and quality assessment officers focus on professional judgment.

**Live website:** [eqai.moip.ai.kr](https://eqai.moip.ai.kr/)

The portal supports Korean, English and Japanese. This repository hosts the static web interface and selected local demonstrations; many specialized services are hosted separately and linked from the portal.

## Research philosophy

| Principle | Approach |
| --- | --- |
| Ambient AI (Zero-Prompt AI) | Embed AI assistance in existing workflows instead of requiring a new prompt for every case. |
| Evidence-based assessment | Ground findings in source documents, explicit assessment rules and verifiable citations. |
| Neuro-symbolic reasoning | Combine rule-based checks with the contextual reasoning of large language models. |
| Agentic orchestration | Coordinate retrieval, evidence verification, analysis and drafting under defined rules and permissions. |
| Human-in-the-loop (HITL) | Keep final quality assessment decisions with qualified human officers. |
| Responsible uncertainty | Defer findings when documents are missing, evidence conflicts or the basis for a conclusion is insufficient. |

### Ambient AI: from prompting to embedded assistance

The EQAI portal describes an operational model in which AI pre-assessment starts when a case is assigned, and its results are made available in the officer's regular worklist.

```mermaid
flowchart TD
    A[Case assignment] --> B[Recognize diagnosis ID]
    B --> C[Retrieve source documents and rules]
    C --> D[AI pre-assessment and evidence verification]
    D --> E[Integrate results into the worklist]
    E --> F[Human review]
    F --> G[Confirm, revise or defer]
```

Ambient AI describes the workflow; Agentic AI describes the execution technology supporting it. Zero-prompt does not mean zero oversight: officers review the underlying evidence and retain responsibility for final determinations.

Learn more in the [Ambient AI workflow demonstration](https://eqai.moip.ai.kr/ambient-ai.html). Its illustrative cases are fictional.

## Service ecosystem

The portal organizes services for everyday examination and assessment work, research, learning and experimentation. Selected entry points are listed below; the live portal provides the current service catalog and availability labels.

| Service | Purpose |
| --- | --- |
| [Daily Examination Quality](https://eqai.moip.ai.kr/notice/) | Quality issues and daily briefings |
| [Case Management](https://consultation.moip.ai.kr/) | Manage and share examination and assessment cases |
| [Assessment Criteria Archive](https://eqrules.moip.ai.kr/) | Access assessment guidelines and criteria |
| [Assessment Sheet](https://sheet.eqai-6414.chatgpt.site/) | Record findings, manage assessment records and view statistics |
| [Diagnosis Support AI — discontinued](https://eqai.moip.ai.kr/paused/quality.html) | Standalone service ended following integration with other AI services |
| [Marie AI Control Center](https://marie-control-center.inwardis.chatgpt.site/) | AI workspace integrating PEQ Rule Engine and KIPRIS PLUS |
| [Examination Quality Skill Archive](https://skill.inwardis.chatgpt.site/) | Expert-rule and LLM-guided notice-review skills |
| [Claims Review System](https://claims.moip.ai.kr/) | AI-assisted patent claim drafting and review |
| [ClaimsCheck](https://cc.moip.ai.kr/) | Claim decomposition, elements and dependency visualization |
| [Patent Search Agent](https://patent.moip.ai.kr/) | AI-assisted prior-art retrieval and ranking |
| [Patent Exam Prompt Manager](https://pm.moip.ai.kr/) | Manage patent and utility model examination prompts |
| [Quri AI Review Lead](https://aireviewer.moip.ai.kr/) | Identify potential examination issues using past assessment findings |
| [Quri's Examination Checklist](https://checklist.moip.ai.kr/) | Self-check against recurring mistakes without runtime LLM calls |
| [Open Weights LLM](https://open.moip.ai.kr/) | Experiment with open-weight language models |
| [Idea Lab](https://idealab.moip.ai.kr/) | Explore ideas and AI tools for examination quality |
| [Cafe-BARA](https://cafe-bara.inwardis.chatgpt.site/cafe-bara) | AI-assisted document editing, translation and everyday work |
| [EQ Arcade](https://enter.moip.ai.kr/) | Game-based learning and examination knowledge |
| [AI Quality Assessment System Survey](https://query.eqai-6414.chatgpt.site/) | Collect user feedback for improvement |
| [Trademark & Design Compare](https://eqai.moip.ai.kr/trademarkbot/) | Comparison service; currently marked as paused in the portal |

Some services are experimental, in beta, paused or subject to access restrictions. Listing a service does not imply that its underlying implementation resides in this repository or that all features are available to every visitor.

## Research and exhibitions

| Project | Research focus |
| --- | --- |
| [PEQ Rule Engine](https://peqrule.moip.ai.kr/) | Explicit Fact–Rule–Evidence relationships, rule-based diagnosis and evidence tracing |
| [Markush Claim Examination Research](https://markush.caipex.site/) | Chemical claim scope, R groups, exclusions and documentary evidence for novelty and inventive-step review |
| [Future of Examination Quality](https://research.caipex.site/) | Experimental evidence-led workflows, explicit rules, UNKNOWN states and human review |
| [NOEMA Portal](https://creative-lab.moip.ai.kr/) | Interactive creative research into AI cognition and expression |
| [MOIP Continuity Dummy](https://dummy.moip.ai.kr/) | Experimental and training environment for workflow continuity |

Research demonstrations are not authoritative examination decisions. Fictional cases and experimental results must be distinguished from actual case records.

## Technical direction

EQAI's broader architecture explores hybrid retrieval, agentic orchestration, explicit rule guardrails, evidence verification and LLM-assisted analysis. The portal describes a functional agent model covering retrieval, audit, drafting and support; not every agent necessarily runs for every assessment.

The repository itself contains a lightweight static frontend:

- HTML, CSS and JavaScript, hosted through GitHub Pages with a custom domain.
- Korean, English and Japanese interfaces, service search and responsive navigation.
- Light and dark themes, interactive service constellation and reduced-motion support.
- Progressive Web App (PWA) manifest and service worker.
- An optional interactive 3D service card for Case Management, with a static fallback.
- Browser regression and 3D performance test scripts.

### Repository structure

```text
eqai/
├── index.html           # Main portal and service catalog
├── ambient-ai.html      # Ambient AI workflow demonstration
├── cosmos.css           # Constellation styles
├── cosmos.js            # Constellation interactions
├── assets/              # 3D modules and visual assets
├── images/              # Image assets
├── icons/               # PWA and interface icons
├── notice/              # Daily examination quality
├── contest/             # Contest content
├── trademarkbot/        # Trademark/design entry point
├── welcomebot/          # Welcome-related content
├── docs/reviews/        # Review documentation
├── tests/               # Browser and performance checks
├── manifest.json        # PWA metadata
├── sw.js                # Service worker
└── CNAME                # Custom domain
```

### Run locally

No application build step is required to serve the static portal. From the repository root:

```bash
git clone https://github.com/teamprotofelix/eqai.git
cd eqai
python -m http.server 8000
```

Open [http://localhost:8000/](http://localhost:8000/). Python 3 is required for this example. Linked external services and externally hosted resources may require an internet connection and their own access permissions.

### Validation

The repository includes mobile visibility and interaction regression tests and a living-card performance test. See [tests/README.md](tests/README.md) for dependencies, browser setup, coverage and limitations.

```bash
node tests/mobile-visibility.cjs
```

The documented browser test requires Node.js, Playwright and Chromium. Desktop mobile emulation is not equivalent to testing on a physical mobile device.

## Quality and trust

EQAI's evaluation direction includes:

| Evaluation area | Candidate measures |
| --- | --- |
| Evidence quality | Groundedness and citation accuracy |
| Embedded workflow | Zero-prompt rate and readiness before human review |
| Reliability | Officer correction rate, appropriate abstention and exception handling |
| Operational usefulness | Review time and traceability of documents, rules and findings |

These are evaluation dimensions, not published performance results. No measured accuracy, savings or achievement rates are claimed here.

## Development roadmap

| Horizon | Direction |
| --- | --- |
| Now | Stabilize embedded pre-assessment, automatic result integration and officer review. |
| Near term | Improve retrieval failure handling, retries, deduplication, citation traceability and evaluation metrics. |
| Mid term | Refine hybrid/graph retrieval, rule–LLM integration, review feedback and domain-specific validation. |
| Long term | Expand trustworthy embedded AI assistance across intellectual property workflows while preserving human accountability. |

The roadmap describes development goals, not a commitment that all capabilities are already deployed.

## Responsible use and contributions

EQAI is designed to support, not replace, professional judgment. Its outputs are not binding examination decisions or legal advice. Always verify the source documents, applicable rules and relevant legal requirements.

When proposing changes, keep service availability labels accurate, preserve the custom domain and existing links, check Korean/English/Japanese content, test mobile and desktop layouts, and avoid exposing credentials, unpublished application materials or personal information. Report defects or propose improvements through [GitHub Issues](https://github.com/teamprotofelix/eqai/issues).

Public repository visibility alone does not grant a license to reuse all code, images or third-party materials. No repository-wide license is asserted here.

## Project

**Examination Quality Research AI Center · TeamProtoFelix**

Public-interest AI service development and research for intellectual property examination quality.

- Portal: [https://eqai.moip.ai.kr/](https://eqai.moip.ai.kr/)
- Repository: [teamprotofelix/eqai](https://github.com/teamprotofelix/eqai)
- Related research: [CAIPEX](https://caipex.site/)

## 한국어 소개

심사품질 AI센터(EQAI)는 특허·상표·디자인 심사품질의 객관성, 정확성, 일관성 및 근거 추적성을 높이기 위한 AI 연구·실무 지원 서비스 허브입니다.

단순한 AI 호출 방식에서 나아가, 진단대상 배정을 시작점으로 AI가 선행진단을 수행하고 그 결과를 기존 업무화면에 탑재하는 Ambient AI(업무 내재형 AI)를 지향합니다. 진단관이 원문과 진단규칙을 확인하고 결과를 검수·수정·보류·확정하는 인간 중심 운영을 핵심 원칙으로 삼습니다.

이 저장소는 서비스 허브의 정적 웹 인터페이스와 일부 자체 시연 기능을 관리합니다. 연결된 전문 서비스의 구현과 운영은 각 서비스의 별도 환경에 따르며, 연구·실험 결과는 실제 심사 판단과 구분합니다.

**인공지능을 통한 심사품질의 발전 — 근거, 추론, 인간과 AI의 협업.**
