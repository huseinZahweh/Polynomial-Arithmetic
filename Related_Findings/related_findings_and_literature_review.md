# Polynomial Arithmetic in $GF(2^m)$: Algorithms, Cryptographic Applications, and Learning Platforms — An Integrative Literature Review

**Project:** Finite Field Lab, EECE 455 Cryptography and Network Security, Project 3 (Polynomial Arithmetic)
**Review form:** Integrative literature review. The author chose this form at the ARS review-form note.
**Produced with:** academic-research-skills (ARS) plugin v3.24.5, `deep-research` skill v2.12.1, `lit-review` mode. The workflow ran the bibliography, source-verification, and synthesis stages, with a counter-evidence search against confirmation bias.
**Search and verification date:** November 29, 2026
**Sources included:** 86

---

## Abstract

**Purpose.** This review assembles the evidence base for the Finite Field Lab, a web platform that teaches arithmetic in binary finite fields $GF(2^m)$ at the sizes used in cryptographic standards. It asks four questions:
1. Which algorithms implement $GF(2^m)$ arithmetic?
2. Where are binary fields used in cryptography, and what is their current standing?
3. Which implementation-security concerns apply?
4. What do comparable platforms and learning research imply for teaching this material?

**Method.** The search covered Crossref, OpenAlex, Semantic Scholar, arXiv, standards bodies, publisher catalogs, and the web, for 1960–2026. It included a deliberate search for counter-evidence. Every source was verified by DOI or API lookup, or by opening it, and was graded for evidence level and quality.

**Findings.** Seven themes emerge:
- **Algorithms.** The algorithms are mature and still being optimized for hardware and quantum circuits.
- **Applications.** Binary fields remain essential to AES, XTS-AES, GCM, and the post-quantum scheme HQC that NIST selected in 2025, even though NIST deprecated binary elliptic curves in 2023.
- **Implementation.** Transparent, teaching-oriented code conflicts with constant-time execution.
- **Platforms.** Comparable platforms either stop at small fields, compute without explaining, or cover a single cipher. The closest evaluated tool, AESvisual, recorded student comments that it "did not explain the multiplication and addition over $GF(2^8)$."
- **Learning design.** Engagement, worked examples, and retrieval practice are well supported, but worked examples can backfire for advanced learners.
- **Gamification and AI.** Both have positive average effects, contested by studies showing harm when they are poorly designed or lack guardrails.

**Contribution.** The review identifies five knowledge gaps and maps each to a design response in the Finite Field Lab. The most important gap, an empirical evaluation with students, remains open.

---

## 1. Introduction

### 1.1 Context and problem

A finite field with $2^m$ elements is realized as polynomials over $GF(2)$ reduced modulo an irreducible polynomial of degree $m$ (Lidl & Niederreiter, 1994). Arithmetic in such fields underlies several technologies:
- the AES S-box and MixColumns (Daemen & Rijmen, 2002);
- the tweak and authentication computations of XTS-AES and GCM (Dworkin, 2007, 2010);
- binary elliptic curves (Hankerson et al., 2004);
- the error-correcting codes inside current post-quantum schemes (Aguilar-Melchor et al., 2024).

The EECE 455 project requires software that performs reduction, inversion, addition, subtraction, multiplication, and division in $GF(2^{163})$, extensible to $m \in \{233, 239, 283, 409, 571\}$, with binary and hexadecimal input and output. The team chose to make that software teach as well as compute (Abbas et al., 2026). That choice draws on five bodies of literature at once: mathematics, algorithm engineering, standards, implementation security, and learning science. This review integrates them.

### 1.2 Research questions

- **RQ1 (Algorithms):** Which algorithms implement $GF(2^m)$ arithmetic, and what are their trade-offs?
- **RQ2 (Applications):** Where are binary fields used in cryptography, and what is their current standing in the standards?
- **RQ3 (Implementation security):** Which implementation concerns apply, and how do they affect an educational tool?
- **RQ4 (Platforms and pedagogy):** What do comparable platforms offer, and what does learning research recommend?

### 1.3 Scope

| In scope | Out of scope |
| :--- | :--- |
| Binary fields $GF(2^m)$ in polynomial basis; normal-basis methods only where they inform polynomial-basis inversion | Odd-characteristic fields and prime-field ECC, except as contrast |
| Standards that specify binary-field arithmetic (AES, XTS-AES, GCM, binary ECC, HQC) | Lattice-based post-quantum schemes (ML-KEM) beyond noting that HQC is a backup to them |
| Platforms that compute or teach finite-field arithmetic | General cryptography courseware without finite-field content |
| Learning research on visualization, worked examples, retrieval practice, gamification, and AI tutoring | Domain-specific learning studies outside STEM |

---

## 2. Search Strategy and Methods

### 2.1 Search parameters

```
DATABASES:      Crossref REST API; OpenAlex; Semantic Scholar Graph API; arXiv API;
                web search (2023–2026 work, platforms); NIST CSRC; IEEE SA; SECG;
                publisher catalogs (Springer, CUP, CRC, Pearson); course materials (Guidelines/)
KEYWORDS:       "binary field" OR "GF(2^m)" OR "characteristic two"
                AND (reduction OR multiplier OR "carry-less" OR Karatsuba OR inverse OR
                     "Itoh-Tsujii" OR irreducib* OR factor*)
                | (AES OR XTS OR GCM OR GHASH OR "binary elliptic curve" OR HQC OR McEliece)
                | ("algorithm visualization" OR "worked example*" OR "testing effect" OR
                   gamification OR chatbot* OR "AI tutor*" OR "AES visualization" OR
                   "finite field calculator")
COUNTER-EVIDENCE: gamification AND (negative OR harm) | "generative AI" AND harm AND learning |
                "expertise reversal" | "Weil descent" AND "binary" AND (subexponential OR attack)
DATE RANGE:     1960–2026. Seminal works are kept regardless of age; 2023–2026 is preferred for
                standards status, post-quantum cryptography, and AI in education.
LANGUAGE:       English
DOCUMENT TYPES: journal articles, conference papers, books, standards, technical reports,
                preprints (flagged), software documentation and live web platforms
```

### 2.2 Inclusion and exclusion criteria

| Criterion | Include | Exclude |
| :--- | :--- | :--- |
| Relevance | Defines or analyzes an algorithm the platform implements; specifies a standard it reproduces; is a comparable platform; or reports evidence on a teaching technique it uses | Tangential cryptography, or education outside STEM |
| Quality | Peer-reviewed venue, standards body, established publisher, or primary documentation of a platform | Unverifiable records, or pages that do not load or show the claimed content |
| Currency | Any date for foundational results; the most recent authoritative source for fast-moving topics | Superseded versions, unless cited as history |
| Verifiability | Existence and metadata confirmed independently (Section 2.4) | "Difficult to verify" is treated as fail (ARS Iron Rule) |

### 2.3 Screening record

This integrative review did not log every database hit, so a full PRISMA-style count of records identified is **not reported**; reporting one would invent numbers. The screening was recorded at the level of candidate sources:

- **92 explicit metadata lookups** (Crossref, OpenAlex, Semantic Scholar, arXiv) were run, plus about 10 web-search candidates for platforms.
- **86 sources were included.**
- **Excluded candidates, with reasons:**

| Candidate | Reason for exclusion |
| :--- | :--- |
| PlanetCalc page `planetcalc.com/8595` (inherited from the earlier draft) | The page is an unrelated arithmetic-sequence calculator; no PlanetCalc finite-field page could be confirmed |
| everycalculators.com extension-field calculator | Page returned HTTP 403; its features could not be verified |
| *Serious Cryptography* (2nd ed.) | No reliable bibliographic record resolved (the Crossref top hit was a download page) |
| Preprint "ChatGPT for good? On opportunities and challenges of large language models for education," 2023 | Only a preprint record resolved; it was superseded in scope by peer-reviewed meta-analyses |
| FIPS 203 (ML-KEM) | Lattice-based, so outside this review's binary-field scope |
| Quantum resource estimates for elliptic-curve discrete logarithms, ASIACRYPT 2017 | Concerns prime-field ECC; Shor (1997) suffices for the claim made |
| Several Crossref top hits for 2025 FPGA and ECC papers | Wrong paper matched (title mismatch); the arXiv records were used instead |
| Two 2025–2026 meta-analysis preprints on generative AI and achievement | Preprint or in-review status could not be confirmed; peer-reviewed alternatives were used |

### 2.4 Verification protocol (ARS source-verification tiers)

- **Tier 0:** exact normalized title and first-author match on Semantic Scholar, falling back to OpenAlex.
- **Tier 1:** DOI resolution on Crossref, with title similarity and first-author check. A similarity score below 0.70 flags `DOI_MISMATCH`.
- **Tier 2:** sources without a DOI were checked through the arXiv API, by opening the live page, or by web search.
- **Claim checks:** every specific claim about a source was compared with its abstract, full text, or live page.

The audit trail is in Appendix C.

### 2.5 Distributional skew advisory

The time, methodological, and venue dimensions were analyzed from the metadata (known_N = 86 for each). The geographic dimension was **not assessed**, because study-site metadata is absent for most algorithmic sources.

| Dimension | Distribution | Largest share |
| :--- | :--- | :--- |
| Time (decade) | 1960s: 2, 1970s: 1, 1980s: 8, 1990s: 10, 2000s: 21, 2010s: 20, 2020s: 24 | 2020s = 24/86 (28%) |
| Method | algorithmic/theoretical: 49, normative/standard: 12, tool/documentation: 7, review/meta-analysis: 7, empirical: 5, theoretical: 3, empirical (descriptive): 3 | algorithmic/theoretical = 49/86 (57%) |
| Venue | Springer LNCS: 12; other venues: 74 | LNCS = 12/86 (14%) |

**No dimension reaches the 70% threshold, so no `DISTRIBUTIONAL_SKEW_ADVISORY` is emitted.** The largest concentration is algorithmic/theoretical sources (57%), as expected for a topic whose core is mathematics and algorithms. Empirical learning evidence is a minority of the corpus, which reflects Gap G5.

---

## 3. Source Verification Report

### 3.1 Evidence grading conventions

ARS grades each source on two axes: study-design level (I–VII) and fitness for the claim within its discipline. Under the skill's field-specific adjustments:

- **Mathematics, algorithms, and standards** (Themes 1–4). Here the field's gold standard for "what an algorithm or standard does" is the peer-reviewed proof, benchmark, or the normative document itself. These sources reach Grade A for those claims, even though their study-design level is not experimental.
- **Education research** (Themes 6–7). The field's gold standard is Level III–IV, so meta-analyses (Level I) and randomized trials (Level II) exceed it. Descriptive tool reports are Level VI.

### 3.2 Graded source summary

| Source class | n | Design level | Tier | Overall grade | Use in this review |
| :--- | :---: | :---: | :---: | :---: | :--- |
| Peer-reviewed algorithm, theory, and cryptanalysis papers | 33 | n/a (gold standard for the claim) | tier_1/tier_2 | A | Primary evidence for RQ1–RQ3 |
| Books and handbooks (Springer, CUP, CRC, Pearson) | 13 | VII (expert synthesis) | tier_3 (editorially reviewed) | A–B | Foundations and textbook alignment |
| Standards and technical reports (NIST, IEEE, SECG, JPL) | 12 | VII (committee) | tier_4 (normative) | A for normative claims | Primary evidence for what standards specify |
| Education meta-analyses and reviews | 7 | I, or V for reviews of descriptive studies | tier_1/tier_2 | A–B | Primary evidence for RQ4 |
| Education experiments and field trials | 5 | II–III | tier_1/tier_2 | A–B | Primary evidence for RQ4 |
| Descriptive tool and deployment reports (AESvisual, ECvisual, CS50) | 3 | VI | tier_2 | B–C | Supporting evidence; developers evaluating their own tools (COI flag) |
| Conceptual and working-group papers (Deterding; Naps; Kalyuga) | 3 | VII | tier_2 | B | Frameworks and definitions |
| Preprints (arXiv) | 3 | VI–VII | tier_3 | C (use with caveats) | Recent work only, flagged as not peer-reviewed |
| Software, platforms, and documentation (including the Finite Field Lab) | 7 | n/a | tier_4 | A for self-description only | Platform comparison (Section 4.7) |

Total: 86.

### 3.3 Predatory, conflict-of-interest, and currency screening

**Venues.** All journal and conference venues are established publishers' outlets: Springer LNCS and journals, IEEE, ACM, Elsevier, SIAM, AMS, Wiley, SAGE, Taylor & Francis, Cambridge, CRC, NAS (PNAS), Nature Portfolio (*Scientific Reports*), and MDPI (*Sensors*). No predatory flag was raised. Two venues carry notes:
- MDPI's *Sensors* is an open-access journal indexed in Web of Science and Scopus.
- ICEET 2018 is a smaller IEEE conference, so Imran et al. (2018) is graded C for evidence weight.

**Conflict-of-interest flags.** None of these is disqualifying; each is disclosed so the reader can weigh it.
- AESvisual (Ma et al., 2016), ECvisual (Tao et al., 2012), and the CS50 AI tools (Liu et al., 2024) were evaluated by their own developers.
- Platform documentation is self-description.
- The Finite Field Lab is the authors' own project. Claims about it are descriptive only and are not used as evidence of effectiveness.

**Currency.** Fast-moving claims rely on 2023–2026 sources:
- standards status: Chen et al., 2023; Alagic et al., 2025;
- AI in education: Bastani et al., 2025; Kestin et al., 2025; Wu & Yu, 2024;
- platforms: checked live in November 2026.

---

## 4. Synthesis

### 4.1 Key themes

#### Theme 1 — The mathematics is settled; the teaching choice is representation

**Evidence strength:** Strong. **Sources:** 10, Grade A.

There is no disagreement in the foundational literature:
- A finite field of order $q$ exists exactly when $q$ is a prime power, and fields of equal order are isomorphic (Lidl & Niederreiter, 1994<!--ref:lidl1994-->, 1996<!--ref:lidl1996-->; Mullen & Panario, 2013<!--ref:mullen2013-->).
- $GF(2^m) = GF(2)[x]/\langle m(x)\rangle$ requires $m(x)$ to be irreducible.
- Irreducibility plays for polynomials the role primality plays for integers modulo $p$ (Shoup, 2008<!--ref:shoup2008-->; von zur Gathen & Gerhard, 2013<!--ref:gathen2013-->).

The three textbook traditions differ in emphasis, not in content:
- **Mathematical** (Lidl & Niederreiter, 1996<!--ref:lidl1996-->; Mullen & Panario, 2013<!--ref:mullen2013-->).
- **Algorithmic** (Menezes et al., 1996<!--ref:menezes1996-->; Shoup, 2008<!--ref:shoup2008-->; von zur Gathen & Gerhard, 2013<!--ref:gathen2013-->).
- **Engineering**: Stallings (2020<!--ref:stallings2020-->) and Paar and Pelzl (2010<!--ref:paar2010-->), whose 2024 edition adds post-quantum material (Paar et al., 2024<!--ref:paar2024-->). These present the polynomial basis through XOR addition and bit-level reduction, which is the form standards use for interoperability (NIST, 2001<!--ref:nist2001-->).

The design decision a learning platform faces is therefore presentational. Showing the same element simultaneously as bits, hexadecimal, and a polynomial serves all three traditions at once.

#### Theme 2 — Every fast algorithm is a regrouping of shifts, XORs, and reductions

**Evidence strength:** Strong. **Sources:** 23, Grades A–C.

The algorithmic literature converges on one structural insight.

**Reduction.**
- Fast reduction exploits sparse moduli. Trinomials and pentanomials such as $x^{163}+x^7+x^6+x^3+1$ were chosen by NIST and SECG precisely so that reduction costs a few shifts and XORs per word (Certicom Research, 2010<!--ref:certicom2010-->; NIST, 2013<!--ref:nist2013-->; Schroeppel et al., 1995<!--ref:schroeppel1995-->).
- Hankerson et al. (2000<!--ref:hankerson2000-->) generalized word-level reduction to all NIST moduli.

**Multiplication** shows the same pattern. Comb methods, Montgomery multiplication, the carry-less multiply instruction, and Karatsuba and Mastrovito hardware all compute the Shift-and-XOR product with a different grouping of the same operations (Gueron & Kounavis, 2010<!--ref:gueron2010-->; Halbutogullari & Koç, 2000<!--ref:halbutogullari2000-->; Koç & Acar, 1998<!--ref:koc1998-->; Mastrovito, 1989<!--ref:mastrovito1989-->; Xie et al., 2017<!--ref:xie2017-->). The pattern persists in the newest work:
- FPGA modular multipliers (Kumari et al., 2025<!--ref:kumari2025-->);
- reversible quantum circuits for $GF(2^m)$ multiplication with $O(m^{\log_2 3})$ gate count (Yosri et al., 2025<!--ref:yosri2025-->).

Both of these are preprints, so their specific figures carry Grade C weight.

**Inversion** splits into two families whose relative merit depends on context (see Contradiction CP-004):
- The Extended Euclidean Algorithm and its binary variants (Menezes et al., 1996<!--ref:menezes1996-->; Schroeppel et al., 1995<!--ref:schroeppel1995-->).
- Fermat-based Itoh–Tsujii inversion, which reuses a fast multiplier (Guajardo & Paar, 2002<!--ref:guajardo2002-->; Itoh & Tsujii, 1988<!--ref:itoh1988-->).

**Irreducibility testing** descends from Berlekamp's (1967<!--ref:berlekamp1967-->) factorization and Rabin's (1980<!--ref:rabin1980-->) and Ben-Or's (1981<!--ref:benor1981-->) gcd tests, refined by Cantor and Zassenhaus (1981<!--ref:cantor1981-->). Gao and Panario (1997<!--ref:gao1997-->) improved Rabin's cost estimate by a $\log n$ factor. They also analyzed how likely a random polynomial is to lack small-degree factors, and that analysis explains why an incremental test usually stops early.

**Synthesis.** Because every optimized method preserves the Shift-and-XOR result, a teaching platform loses no correctness by tracing the schoolbook method while computing at scale with a word-level one. This is the dual design the Finite Field Lab adopts: textbook traces, plus block-folding reduction for operands of any size (Abbas et al., 2026<!--ref:abbas2026-->).

#### Theme 3 — Binary fields are leaving elliptic curves and entering post-quantum codes

**Evidence strength:** Strong (normative sources). **Sources:** 31, including 1 counter-evidence source, Grade A.

The applications literature tells a story of change over time.

**Symmetric cryptography, the stable core.** Binary fields have been continuously central here:
- AES performs $GF(2^8)$ inversion and constant multiplication modulo 0x11B (Daemen & Rijmen, 2002<!--ref:daemen2002-->, 2020<!--ref:daemen2020-->; NIST, 2001<!--ref:nist2001-->, 2023a<!--ref:nist2023a-->).
- XTS-AES updates its tweak by one multiplication by $x$ in $GF(2^{128})$ (Dworkin, 2010<!--ref:dworkin2010-->; IEEE, 2008<!--ref:ieee2008-->, 2019<!--ref:ieee2019-->; Rogaway, 2004<!--ref:rogaway2004-->).
- GCM's GHASH evaluates a polynomial over $GF(2^{128})$ (Dworkin, 2007<!--ref:dworkin2007-->; McGrew & Viega, 2004<!--ref:mcgrew2004-->).

**Binary elliptic curves, the declining strand.** They rose with the invention of ECC (Koblitz, 1987<!--ref:koblitz1987-->; Miller, 1986<!--ref:miller1986-->), because point addition and doubling reduce to field addition, multiplication, and inversion (Cohen & Frey, 2005<!--ref:cohen2005-->; Hankerson et al., 2004<!--ref:hankerson2004-->). Ten binary curves were then standardized by NIST (NIST, 2013<!--ref:nist2013-->), and efficient coordinate systems followed (López & Dahab, 1999a<!--ref:lopez1999a-->, 1999b<!--ref:lopez1999b-->). Gaudry et al. (2002<!--ref:gaudry2002-->) showed that Weil descent can weaken some curves over characteristic-2 fields of composite degree, a setting the standardized prime-degree fields avoid. In 2023, however, SP 800-186 declared that elliptic curves over binary fields "are now deprecated" (Chen et al., 2023<!--ref:chen2023-->), while FIPS 186-5 delegated curve definitions to it (NIST, 2023b<!--ref:nist2023b-->). The stated rationale is interoperability and simpler standards, not a practical break (Chen et al., 2023<!--ref:chen2023-->; see Contradiction CP-001).

**Post-quantum cryptography, the new strand.** Shor's (1997<!--ref:shor1997-->) quantum algorithms for factoring and discrete logarithms threaten all elliptic-curve and RSA schemes, binary or prime. In response:
- NIST selected **HQC** in March 2025 (Alagic et al., 2025<!--ref:alagic2025-->).
- HQC works with binary polynomials modulo $x^n - 1$ (Aguilar-Melchor et al., 2018<!--ref:aguilarmelchor2018-->), and its decoder uses a Reed–Solomon code over $GF(2^8)$ (Aguilar-Melchor et al., 2024<!--ref:aguilarmelchor2024-->; Reed & Solomon, 1960<!--ref:reed1960-->).
- Classic McEliece, which descends from McEliece's (1978<!--ref:mceliece1978-->) Goppa-code cryptosystem over $GF(2^m)$, was evaluated but not selected (Alagic et al., 2025<!--ref:alagic2025-->).

**Synthesis.** The *operations* the platform teaches (XOR addition, binary polynomial multiplication with reduction, $GF(2^8)$ arithmetic) remain current. The *motivation* has shifted from binary ECC to symmetric modes and code-based post-quantum cryptography. A platform that still motivates large binary fields only through ECC would be out of date; one that keeps them for their algorithmic lessons and teaches ECC as legacy is consistent with the 2023–2025 standards.

#### Theme 4 — Transparency and constant-time execution pull in opposite directions; bits map to gates

**Evidence strength:** Moderate. **Sources:** 7, Grades A–C.

Timing that depends on secret data leaks keys (Kocher, 1996<!--ref:kocher1996-->). Field arithmetic implemented with lookup tables leaks through cache timing, which motivated bitsliced, constant-time AES-GCM (Käsper & Schwabe, 2009<!--ref:kasper2009-->) and hardware carry-less multiplication (Gueron & Kounavis, 2010<!--ref:gueron2010-->). Teaching code does the opposite: it skips zero bits, branches on overflow, and stops early, precisely so that its steps can be seen.

The same carry-free property that makes the arithmetic easy to trace also makes it cheap in silicon. Low-area binary-field ECC processors have been built for sensor networks, RFID security, and RFID tag chips (Batina et al., 2006<!--ref:batina2006-->; Lee et al., 2008<!--ref:lee2008-->; Liu et al., 2014<!--ref:liu2014-->), and on FPGAs for $GF(2^{163})$ (Imran et al., 2018<!--ref:imran2018-->). The shift and XOR steps a student traces correspond directly to gates in real cryptographic hardware.

**Synthesis.** The two goals cannot be satisfied by one implementation. An educational platform should therefore disclose that it is not suitable for secrets. The literature supports turning this contrast into content rather than hiding it. The Finite Field Lab's guide states the limitation explicitly (Abbas et al., 2026<!--ref:abbas2026-->).

#### Theme 5 — Existing platforms trade scale against explanation

**Evidence strength:** Emerging. **Sources:** 8 platforms or reports, plus the Finite Field Lab itself; mostly Level VI or documentation.

The platforms fall into three groups, each strong on one axis:
1. **Computation tools.** These scale but do not explain: MATLAB's `gf` stops at $m = 16$ (MathWorks, 2026<!--ref:mathworks2026-->), while SageMath and the `galois` library handle arbitrary fields as programming environments (Hostetter, 2026<!--ref:hostetter2026-->; The Sage Developers, 2026<!--ref:sage2026-->).
2. **Web calculators.** These are approachable but small: MiniWebtool reaches $GF(2^6)$ and states that it shows working (MiniWebtool, 2026<!--ref:miniwebtool2026-->), and the UNB calculator reaches $m = 8$ and returns final results (Tervo, 2013<!--ref:tervo2013-->).
3. **Cryptography visualizers.** These explain one cipher. AESvisual covers AES in $GF(2^8)$ (Ma et al., 2016<!--ref:ma2016-->), ECvisual covers elliptic-curve ciphers (Tao et al., 2012<!--ref:tao2012-->), and CrypTool-Online shows AES byte dependencies (CrypTool Project, 2026<!--ref:cryptool2026-->).

The strongest piece of evidence here is that even the best-evaluated visualizer left the field arithmetic under-explained. AESvisual's student comments said it "did not explain the multiplication and addition over $GF(2^8)$," and its authors concluded that the "$GF(2^8)$ arithmetic presentation requires improvement" (Ma et al., 2016<!--ref:ma2016-->). This is a single-site, developer-run, small-scale survey (Section 3.3), so it identifies a need rather than measuring one.

#### Theme 6 — Active engagement and worked examples help, conditional on expertise

**Evidence strength:** Strong, contested at the expertise boundary. **Sources:** 7, including 1 counter-evidence source; Levels I–III, V–VII.

Two converging evidence streams support the platform's core teaching mechanism:
- **Engagement.** For algorithm visualization, *how* learners engage matters more than *what* is shown (Hundhausen et al., 2002<!--ref:hundhausen2002-->). Visualization is "of little educational value unless it engages learners in an active learning activity" (Naps et al., 2002<!--ref:naps2002-->).
- **Worked examples.** For novices, studying them is more efficient than unguided problem solving, because it reduces extraneous cognitive load (Sweller & Cooper, 1985<!--ref:sweller1985-->), especially when examples are structured into labelled subgoals (Atkinson et al., 2000<!--ref:atkinson2000-->). Retrieval practice through low-stakes tests improves retention beyond restudying (Roediger & Karpicke, 2006<!--ref:roediger2006-->).

The boundary condition comes from the expertise reversal effect. Techniques that help novices "can lose their effectiveness and even have negative consequences" for more experienced learners (Kalyuga et al., 2003<!--ref:kalyuga2003-->; see CP-005). Step-labelled traces (shift, reduce, add), self-checks, and puzzles therefore fit novices best, and a platform should let advanced users step past them.

#### Theme 7 — Gamification and AI tutors help on average but can harm without design safeguards

**Evidence strength:** Contested (positive average effects with documented harms). **Sources:** 11, including 2 counter-evidence sources; Levels I–VII.

**Gamification.**
- A meta-analysis finds significant small positive effects on cognitive (g = .49), motivational (g = .36), and behavioral (g = .25) outcomes. Only the cognitive effect was stable in methodologically rigorous studies (Sailer & Homner, 2020<!--ref:sailer2020-->).
- An earlier review likewise found effects that depend on context and users (Hamari et al., 2014<!--ref:hamari2014-->), building on the definition of gamification as game elements in non-game contexts (Deterding et al., 2011<!--ref:deterding2011-->).
- Against this, a longitudinal classroom study found that students in a gamified course "showed less motivation, satisfaction, and empowerment over time" (Hanus & Fox, 2015<!--ref:hanus2015-->).

**AI tutors.**
- A meta-analysis of 24 randomized studies found positive effects of AI chatbots on learning outcomes (Wu & Yu, 2024<!--ref:wu2024-->).
- A 2025 randomized trial found that students learned more in less time with a pedagogically designed AI tutor than in an active-learning class (Kestin et al., 2025<!--ref:kestin2025-->).
- Harvard's course-specific CS50 tools, designed "to guide students toward solutions rather than offer them outright," were received positively (Liu et al., 2024<!--ref:liu2024-->).
- Against this, a field experiment with nearly a thousand students found that unrestricted GPT-4 access improved practice performance but lowered later unaided performance by 17%. A guard-railed tutor largely mitigated the harm (Bastani et al., 2025<!--ref:bastani2025-->).
- Systematic reviews add concerns about accuracy and over-reliance (Kuhail et al., 2023<!--ref:kuhail2023-->; Okonkwo & Ade-Ibijola, 2021<!--ref:okonkwo2021-->).
- Retrieval-augmented generation grounds answers in curated documents to improve factual accuracy (Lewis et al., 2020<!--ref:lewis2020-->).

**Synthesis.** The contradictions resolve on design (CP-002, CP-003). Effects are positive when game elements serve the learning task and AI help is guard-railed and grounded, and negative when they invite social comparison or let students skip the thinking. This matches the Finite Field Lab's choices:
- Field Quest uses personal bests, streaks, hints, and an explanation for every answer, with no public leaderboard.
- The Lab Guide answers from a vetted knowledge base and uses an AI model only as an optional fallback (Abbas et al., 2026<!--ref:abbas2026-->).

Whether these choices *achieve* the positive effects is untested (Gap G5).

### 4.2 Contradictions and resolutions

| ID | Claim A | Claim B | Resolution |
| :--- | :--- | :--- | :--- |
| CP-001 | Weil-descent polynomial systems may have very low complexity, which would weaken binary ECC (Petit & Quisquater, 2012<!--ref:petit2012-->) | Such complexity claims rest on unproven assumptions and are critically reviewed (Galbraith & Gaudry, 2016<!--ref:galbraith2016-->); NIST's deprecation cites interoperability, not an attack (Chen et al., 2023<!--ref:chen2023-->) | **Reconciled (conditional):** the threat is conjectural. Binary ECC is deprecated for standardization reasons, and the review presents it as legacy, not as broken |
| CP-002 | Gamification has small positive effects (Sailer & Homner, 2020<!--ref:sailer2020-->; Hamari et al., 2014<!--ref:hamari2014-->) | A gamified course lowered motivation and satisfaction (Hanus & Fox, 2015<!--ref:hanus2015-->) | **Reconciled (conditional):** the effects depend on context and mechanics. Design implication: tie game elements to the learning task and avoid social-comparison mechanics |
| CP-003 | AI chatbots and tutors improve learning (Wu & Yu, 2024<!--ref:wu2024-->; Kestin et al., 2025<!--ref:kestin2025-->; Liu et al., 2024<!--ref:liu2024-->) | Unrestricted generative AI harmed later unaided performance (Bastani et al., 2025<!--ref:bastani2025-->) | **Reconciled (conditional):** the harm is linked to tools without guardrails, and guard-railed or pedagogically designed tutors mitigate it. Design implication: grounded, guiding assistance |
| CP-004 | The EEA is transparent and textbook-aligned (Menezes et al., 1996<!--ref:menezes1996-->; Stallings, 2020<!--ref:stallings2020-->) | Itoh–Tsujii suits hardware that already has a fast multiplier (Guajardo & Paar, 2002<!--ref:guajardo2002-->; Itoh & Tsujii, 1988<!--ref:itoh1988-->) | **Reconciled (context):** a software teaching platform favors the EEA; hardware favors Itoh–Tsujii |
| CP-005 | Worked examples benefit learners (Sweller & Cooper, 1985<!--ref:sweller1985-->; Atkinson et al., 2000<!--ref:atkinson2000-->) | The benefit can reverse for experienced learners (Kalyuga et al., 2003<!--ref:kalyuga2003-->) | **Reconciled (conditional on expertise):** traces suit novices, and advanced users need a way past them |
| CP-006 | Binary curves are recommended (NIST, 2013<!--ref:nist2013-->; Certicom Research, 2010<!--ref:certicom2010-->) | Binary curves are deprecated (Chen et al., 2023<!--ref:chen2023-->) | **Reconciled (temporal):** the 2023 guidance supersedes the 2013 standard |

#### Cross-paper tension inventory

```yaml
cross_paper_tensions:
  - pair_id: CP-001
    paper_a: "petit2012"
    paper_b: "galbraith2016"
    candidate_basis: "opposite finding direction"
    overlap_topic: "complexity of the ECDLP on binary curves via Weil descent / summation polynomials"
    a_finding: "conjectures low degree of regularity, giving very low complexity"
    a_evidence_pointer: "Semantic Scholar TLDR / abstract-level summary"
    b_finding: "surveys summation-polynomial index calculus and critically reviews complexity claims"
    b_evidence_pointer: "Semantic Scholar TLDR / abstract-level summary"
    pair_assessment: "conditional_difference"
    resolution_status: "resolved_in_synthesis"
    resolution_pointer: "Synthesis > Contradictions and resolutions, row CP-001"
    scholar_confirmation: "pending"
  - pair_id: CP-002
    paper_a: "sailer2020"
    paper_b: "hanus2015"
    candidate_basis: "opposite finding direction"
    overlap_topic: "effect of gamification on motivation in education"
    a_finding: "small positive effects on motivational outcomes (g = .36), less stable in rigorous studies"
    a_evidence_pointer: "abstract"
    b_finding: "gamified course showed less motivation, satisfaction, and empowerment over time"
    b_evidence_pointer: "abstract-level summary"
    pair_assessment: "conditional_difference"
    resolution_status: "resolved_in_synthesis"
    resolution_pointer: "Synthesis > Contradictions and resolutions, row CP-002"
    scholar_confirmation: "pending"
  - pair_id: CP-003
    paper_a: "wu2024"
    paper_b: "bastani2025"
    candidate_basis: "opposite finding direction"
    overlap_topic: "effect of AI chatbot or tutor access on learning outcomes"
    a_finding: "positive effect across 24 randomized studies"
    a_evidence_pointer: "abstract"
    b_finding: "unrestricted GPT-4 access lowered later unaided grades by 17%; guardrails mitigated it"
    b_evidence_pointer: "abstract"
    pair_assessment: "conditional_difference"
    resolution_status: "resolved_in_synthesis"
    resolution_pointer: "Synthesis > Contradictions and resolutions, row CP-003"
    scholar_confirmation: "pending"
  - pair_id: CP-004
    paper_a: "menezes1996"
    paper_b: "itoh1988"
    candidate_basis: "shared construct/outcome/measure"
    overlap_topic: "choice of inversion algorithm in GF(2^m)"
    a_finding: "Extended Euclidean inversion via Bezout coefficients"
    a_evidence_pointer: "book-level description (metadata read scope)"
    b_finding: "inversion by O(log m) multiplications plus squarings"
    b_evidence_pointer: "title/metadata"
    pair_assessment: "conditional_difference"
    resolution_status: "resolved_in_synthesis"
    resolution_pointer: "Synthesis > Contradictions and resolutions, row CP-004"
    scholar_confirmation: "pending"
  - pair_id: CP-005
    paper_a: "sweller1985"
    paper_b: "kalyuga2003"
    candidate_basis: "opposite finding direction"
    overlap_topic: "effectiveness of worked examples"
    a_finding: "worked examples beat problem solving for novices"
    a_evidence_pointer: "metadata (seminal result)"
    b_finding: "novice-effective techniques can lose effectiveness or harm experienced learners"
    b_evidence_pointer: "abstract"
    pair_assessment: "conditional_difference"
    resolution_status: "resolved_in_synthesis"
    resolution_pointer: "Synthesis > Contradictions and resolutions, row CP-005"
    scholar_confirmation: "pending"
  - pair_id: CP-006
    paper_a: "nist2013"
    paper_b: "chen2023"
    candidate_basis: "opposite finding direction"
    overlap_topic: "status of elliptic curves over binary fields in NIST guidance"
    a_finding: "ten binary curves (K-/B-163 to 571) specified"
    a_evidence_pointer: "standard"
    b_finding: "binary-field curves are now deprecated"
    b_evidence_pointer: "SP 800-186 full text (quoted)"
    pair_assessment: "conditional_difference"
    resolution_status: "resolved_in_synthesis"
    resolution_pointer: "Synthesis > Contradictions and resolutions, row CP-006"
    scholar_confirmation: "pending"
  - pair_id: CP-007
    paper_a: "hundhausen2002"
    paper_b: "ma2016"
    candidate_basis: "shared RQ subtopic"
    overlap_topic: "effectiveness of algorithm/cipher visualization"
    a_finding: "how learners use a visualization matters more than what it shows"
    a_evidence_pointer: "Semantic Scholar TLDR"
    b_finding: "positive classroom survey; field arithmetic under-explained"
    b_evidence_pointer: "full text (searched)"
    pair_assessment: "no_material_conflict"
    resolution_status: "not_applicable"
    scholar_confirmation: "pending"
```

**Coverage note.** There are 86 papers in the corpus, and 7 candidate pairs were considered. They were chosen for opposite finding direction, shared constructs, or a shared research-question subtopic. This is a **scoped advisory scan, not complete pairwise contradiction detection**. Pairs across topic neighborhoods that are not surfaced here may exist, and their absence is not claimed. Bibliographic coupling was not used to exclude any pair. The scholar should confirm each `resolution_pointer` and may flag further pairs.

### 4.3 Knowledge gaps

| # | Gap | Type | Evidence | Platform response |
| :---: | :--- | :--- | :--- | :--- |
| G1 | No platform combines cryptographic field sizes with step-level explanation | Empirical (tooling) | Theme 5: tools stop at $m \le 16$, compute without steps, or cover only $GF(2^8)$; AESvisual students asked for the arithmetic to be explained (Ma et al., 2016<!--ref:ma2016-->) | 13 fields up to $GF(2^{571})$; operands up to 4,194,304 bits; Shift-and-XOR, reduction, Table 4.7 EEA, and irreducibility traces at every size (Abbas et al., 2026<!--ref:abbas2026-->) |
| G2 | Passive visualizations teach poorly | Methodological | Hundhausen et al. (2002<!--ref:hundhausen2002-->); Naps et al. (2002<!--ref:naps2002-->) | Bit toggles, stepped traces, self-checks, Bit Vault puzzles, timed Lightning Round (Abbas et al., 2026<!--ref:abbas2026-->) |
| G3 | The rationale for large binary fields is out of date where it relies on ECC | Temporal | Chen et al. (2023<!--ref:chen2023-->); Alagic et al. (2025<!--ref:alagic2025-->) | Motivation through AES, XTS-AES, GCM, and codes; binary ECC presented as legacy (Abbas et al., 2026<!--ref:abbas2026-->) |
| G4 | Transparent teaching code cannot be constant-time | Theoretical (design tension) | Kocher (1996<!--ref:kocher1996-->); Käsper and Schwabe (2009<!--ref:kasper2009-->) | The limitation is stated and taught as content (Abbas et al., 2026<!--ref:abbas2026-->) |
| G5 | No learning-outcome evidence for large-field arithmetic tools | Empirical | Platform reports are Level VI surveys or none (Ma et al., 2016<!--ref:ma2016-->; Tao et al., 2012<!--ref:tao2012-->); the positive effects of gamification and AI depend on design (CP-002, CP-003) | **Open.** A pre-test/post-test evaluation with usage logging is the platform's most important next step |

### 4.4 Evidence convergence map

```
Strong:    [==========] T1 Foundations          (10 sources, Grade A)
Strong:    [==========] T2 Algorithms           (23 sources, Grades A–C)
Strong:    [==========] T3 Applications/status  (31 sources incl. 1 counter, Grade A)
Strong*:   [========  ] T6 Learning design      (7 sources incl. 1 counter, Levels I–VII; *conditional on expertise)
Contested: [======    ] T7 Gamification & AI   (11 sources incl. 2 counter; positive averages, documented harms)
Moderate:  [=====     ] T4 Security & hardware (7 sources, Grades A–C)
Emerging:  [===       ] T5 Comparable platforms(8 sources, Level VI / documentation)
Gap:       [          ] Learning outcomes of large-field arithmetic platforms (0 sources)
```

### 4.5 Theoretical integration

The design implications above fit one framework built from three pieces of learning theory:

1. **Cognitive load theory** (Sweller & Cooper, 1985<!--ref:sweller1985-->; Kalyuga et al., 2003<!--ref:kalyuga2003-->) explains *why* step-labelled traces help novices and *when* they stop helping.
2. **The engagement taxonomy** (Naps et al., 2002<!--ref:naps2002-->; Hundhausen et al., 2002<!--ref:hundhausen2002-->) explains *which* interactions turn a trace into learning.
3. **Retrieval practice** (Roediger & Karpicke, 2006<!--ref:roediger2006-->) explains why self-checks and quizzes consolidate it.

Gamification and AI guidance are *amplifiers* in this framework, not mechanisms. They raise engagement and access to help, but they help only when they keep the learner doing the cognitive work (Bastani et al., 2025<!--ref:bastani2025-->; Sailer & Homner, 2020<!--ref:sailer2020-->).

The cryptographic literature (Themes 2–3) supplies the *content*. That content has a property that suits this framework: every optimized algorithm reduces to the same visible operations. A platform can therefore teach the transparent form while honestly claiming fidelity to production methods.

### 4.6 Comparison with similar platforms

Entries come from each platform's documentation or live page (November 2026). "Not stated" means the source is silent on that feature.

| Platform | Largest binary field | Shows each step | Cryptographic sizes (163 to 571 bits) | Lessons and self-checks | Game | Built-in guide | Crypto applications |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| MATLAB `gf` (MathWorks, 2026<!--ref:mathworks2026-->) | $GF(2^{16})$ | No | No | No | No | No | No |
| SageMath (The Sage Developers, 2026<!--ref:sage2026-->) | Arbitrary | No (programming environment) | By programming | No | No | No | By programming |
| `galois` library (Hostetter, 2026<!--ref:hostetter2026-->) | Arbitrary | Not stated | By programming | No | No | No | Reed–Solomon, BCH |
| MiniWebtool (2026<!--ref:miniwebtool2026-->) | $GF(2^6)$ | Yes (stated) | No | No | No | No | No |
| UNB calculator (Tervo, 2013<!--ref:tervo2013-->) | $GF(2^8)$ | No (final results) | No | Course notes | No | No | No |
| AESvisual (Ma et al., 2016<!--ref:ma2016-->) | $GF(2^8)$ only | Yes, for AES | No | Practice mode | No | No | AES only |
| ECvisual (Tao et al., 2012<!--ref:tao2012-->) | Not stated | Yes, for ECC | Not stated | Not stated | No | No | ECC only |
| CrypTool-Online AES (CrypTool Project, 2026<!--ref:cryptool2026-->) | $GF(2^8)$ inside AES | Byte dependencies | No | Not stated | No | No | AES only |
| **Finite Field Lab** (Abbas et al., 2026<!--ref:abbas2026-->) | **$GF(2^{571})$, 13 fields; operands up to 4,194,304 bits** | **Yes: Shift-and-XOR, reduction, Table 4.7 EEA, irreducibility checkpoints** | **Yes, all six required fields** | **7 lessons, self-checks, timed quiz** | **Field Quest** | **Lab Guide (knowledge base plus optional grounded AI)** | **XTS-AES, GCM/GHASH, binary ECC, AES S-box** |

**Distinctiveness.** Among the platforms reviewed here, only the Finite Field Lab combines four things:
1. step-level explanation at the field sizes standards use;
2. explanation of the binary-field arithmetic itself, the need AESvisual's students reported (Ma et al., 2016<!--ref:ma2016-->);
3. four linked applications rather than one;
4. a learning layer built on the evidence in Themes 6–7.

It also verifies inverses and quotients by multiplying back, and is backed by an independent audit of 10,000 cases (Abbas et al., 2026<!--ref:abbas2026-->).

The comparison is bounded by the platforms this search found; commercial or unpublished tools may exist. Unlike AESvisual, the Finite Field Lab has no learning evaluation yet (G5).

### 4.7 Synthesis limitations

- **Read scope.** Most sources were assessed at metadata or abstract level. Full texts were read, or searched, for SP 800-186 and AESvisual, and for the platforms' live pages. Method-level critique is therefore limited (Appendix A).
- **Evidence levels in Themes 1–4.** The grades there reflect field-relative fitness: proofs, benchmarks, and normative documents. They do not reflect experimental design levels.
- **Contradiction search.** The tension inventory is a scoped scan, not exhaustive pairwise detection.
- **Single reviewer.** Screening and synthesis were done by one AI-assisted reviewer, not two independent screeners.

---

## 5. Acknowledged Limitations of the Review

1. **Form.** This is an integrative, not a systematic, review. It has no registered protocol, no dual screening, and no formal risk-of-bias assessment, and it does not claim exhaustive coverage.
2. **Counts.** Search-hit counts per database were not logged, so a PRISMA-style flow is not reported (Section 2.3).
3. **Platforms.** Platform features were checked on one date and can change. Two candidate platforms could not be verified and were excluded.
4. **Preprints.** Three preprints are included, flagged and graded C. Their specific figures should be treated as provisional.
5. **Self-reference.** Claims about the Finite Field Lab describe its features. They are not evidence of its effectiveness.

---

## 6. AI-Assistance Disclosure

This review was produced with AI assistance: Claude (Anthropic), operating the academic-research-skills `deep-research` skill in `lit-review` mode.
- **The AI ran:** the database and API searches, metadata verification, abstract and full-text claim checks, grading, and drafting.
- **The author decided:** the review form and scope.
- **Remaining human checks:**
  - Every reference was verified to exist by the automated checks recorded in Appendix C; none was accepted on the AI's recall alone.
  - Because most sources were read at abstract or metadata level, the team should read the key sources before presenting specific findings as their own reading.
  - Each `scholar_confirmation: pending` entry in Section 4.2 awaits the team's confirmation.

---

## References

Abbas, H., Tarhini, H., Zahweh, H., & Zahreddine, A. (2026). *Finite Field Lab: Polynomial arithmetic in GF(2^m)* [Computer software and web application]. GitHub. https://github.com/huseinZahweh/Polynomial-Arithmetic

Aguilar-Melchor, C., Aragon, N., Deneuville, J.-C., Gaborit, P., Lacan, J., & Zémor, G. (2024). Efficient error-correcting codes for the HQC post-quantum cryptosystem. *Designs, Codes and Cryptography, 92*(12), 4511–4530. https://doi.org/10.1007/s10623-024-01507-6

Aguilar-Melchor, C., Blazy, O., Deneuville, J.-C., Gaborit, P., & Zémor, G. (2018). Efficient encryption from random quasi-cyclic codes. *IEEE Transactions on Information Theory, 64*(5), 3927–3943. https://doi.org/10.1109/TIT.2018.2804444

Alagic, G., Bros, M., Ciadoux, P., Cooper, D., Dang, Q., Dang, T., Kelsey, J., Lichtinger, J., Liu, Y.-K., Miller, C., Moody, D., Peralta, R., Perlner, R., Robinson, A., Silberg, H., Smith-Tone, D., & Waller, N. (2025). *Status report on the fourth round of the NIST post-quantum cryptography standardization process* (NIST Interagency Report 8545). National Institute of Standards and Technology. https://doi.org/10.6028/NIST.IR.8545

Atkinson, R. K., Derry, S. J., Renkl, A., & Wortham, D. (2000). Learning from examples: Instructional principles from the worked examples research. *Review of Educational Research, 70*(2), 181–214. https://doi.org/10.2307/1170661

Bastani, H., Bastani, O., Sungu, A., Ge, H., Kabakcı, Ö., & Mariman, R. (2025). Generative AI without guardrails can harm learning: Evidence from high school mathematics. *Proceedings of the National Academy of Sciences, 122*(26), Article e2422633122. https://doi.org/10.1073/pnas.2422633122

Batina, L., Mentens, N., Sakiyama, K., Preneel, B., & Verbauwhede, I. (2006). Low-cost elliptic curve cryptography for wireless sensor networks. In *Security and Privacy in Ad-Hoc and Sensor Networks (ESAS 2006)* (Lecture Notes in Computer Science, Vol. 4357, pp. 6–17). Springer. https://doi.org/10.1007/11964254_3

Ben-Or, M. (1981). Probabilistic algorithms in finite fields. In *22nd Annual Symposium on Foundations of Computer Science* (pp. 394–398). IEEE. https://doi.org/10.1109/SFCS.1981.37

Berlekamp, E. R. (1967). Factoring polynomials over finite fields. *Bell System Technical Journal, 46*(8), 1853–1859. https://doi.org/10.1002/j.1538-7305.1967.tb03174.x

Cantor, D. G., & Zassenhaus, H. (1981). A new algorithm for factoring polynomials over finite fields. *Mathematics of Computation, 36*(154), 587–592. https://doi.org/10.1090/S0025-5718-1981-0606517-5

Certicom Research. (2010). *SEC 2: Recommended elliptic curve domain parameters* (Version 2.0). Standards for Efficient Cryptography Group. https://www.secg.org/sec2-v2.pdf

Chen, L., Moody, D., Regenscheid, A., Robinson, A., & Randall, K. (2023). *Recommendations for discrete logarithm-based cryptography: Elliptic curve domain parameters* (NIST Special Publication 800-186). National Institute of Standards and Technology. https://doi.org/10.6028/NIST.SP.800-186

Cohen, H., & Frey, G. (Eds.). (2005). *Handbook of elliptic and hyperelliptic curve cryptography*. Chapman & Hall/CRC. https://doi.org/10.1201/9781420034981

CrypTool Project. (2026). *AES (step-by-step)* [Web application]. CrypTool-Online. Retrieved November 29, 2026, from https://www.cryptool.org/en/cto/aes-step-by-step

Daemen, J., & Rijmen, V. (2002). *The design of Rijndael: AES, the Advanced Encryption Standard*. Springer. https://doi.org/10.1007/978-3-662-04722-4

Daemen, J., & Rijmen, V. (2020). *The design of Rijndael: The Advanced Encryption Standard (AES)* (2nd ed.). Springer. https://doi.org/10.1007/978-3-662-60769-5

Deterding, S., Dixon, D., Khaled, R., & Nacke, L. (2011). From game design elements to gamefulness: Defining "gamification." In *Proceedings of the 15th International Academic MindTrek Conference* (pp. 9–15). ACM. https://doi.org/10.1145/2181037.2181040

Dworkin, M. (2007). *Recommendation for block cipher modes of operation: Galois/Counter Mode (GCM) and GMAC* (NIST Special Publication 800-38D). National Institute of Standards and Technology. https://doi.org/10.6028/NIST.SP.800-38D

Dworkin, M. (2010). *Recommendation for block cipher modes of operation: The XTS-AES mode for confidentiality on storage devices* (NIST Special Publication 800-38E). National Institute of Standards and Technology. https://doi.org/10.6028/NIST.SP.800-38E

Galbraith, S. D., & Gaudry, P. (2016). Recent progress on the elliptic curve discrete logarithm problem. *Designs, Codes and Cryptography, 78*(1), 51–72. https://doi.org/10.1007/s10623-015-0146-7

Gao, S., & Panario, D. (1997). Tests and constructions of irreducible polynomials over finite fields. In F. Cucker & M. Shub (Eds.), *Foundations of Computational Mathematics* (pp. 346–361). Springer. https://doi.org/10.1007/978-3-642-60539-0_27

von zur Gathen, J., & Gerhard, J. (2013). *Modern computer algebra* (3rd ed.). Cambridge University Press. https://doi.org/10.1017/CBO9781139856065

Gaudry, P., Hess, F., & Smart, N. P. (2002). Constructive and destructive facets of Weil descent on elliptic curves. *Journal of Cryptology, 15*(1), 19–46. https://doi.org/10.1007/s00145-001-0011-x

Guajardo, J., & Paar, C. (2002). Itoh–Tsujii inversion in standard basis and its application in cryptography and codes. *Designs, Codes and Cryptography, 25*(2), 207–216. https://doi.org/10.1023/A:1013860532636

Gueron, S., & Kounavis, M. E. (2010). Efficient implementation of the Galois Counter Mode using a carry-less multiplier and a fast reduction algorithm. *Information Processing Letters, 110*(14–15), 549–553. https://doi.org/10.1016/j.ipl.2010.04.011

Halbutogullari, A., & Koç, Ç. K. (2000). Mastrovito multiplier for general irreducible polynomials. *IEEE Transactions on Computers, 49*(5), 503–518. https://doi.org/10.1109/12.859542

Hamari, J., Koivisto, J., & Sarsa, H. (2014). Does gamification work? A literature review of empirical studies on gamification. In *2014 47th Hawaii International Conference on System Sciences* (pp. 3025–3034). IEEE. https://doi.org/10.1109/HICSS.2014.377

Hankerson, D., López Hernandez, J., & Menezes, A. (2000). Software implementation of elliptic curve cryptography over binary fields. In *Cryptographic Hardware and Embedded Systems (CHES 2000)* (Lecture Notes in Computer Science, Vol. 1965, pp. 1–24). Springer. https://doi.org/10.1007/3-540-44499-8_1

Hankerson, D., Menezes, A., & Vanstone, S. (2004). *Guide to elliptic curve cryptography*. Springer. https://doi.org/10.1007/b97644

Hanus, M. D., & Fox, J. (2015). Assessing the effects of gamification in the classroom: A longitudinal study on intrinsic motivation, social comparison, satisfaction, effort, and academic performance. *Computers & Education, 80*, 152–161. https://doi.org/10.1016/j.compedu.2014.08.019

Hostetter, M. (2026). *galois: A performant NumPy extension for Galois fields and their applications* (Version 0.4.11) [Computer software]. https://github.com/mhostetter/galois

Hundhausen, C. D., Douglas, S. A., & Stasko, J. T. (2002). A meta-study of algorithm visualization effectiveness. *Journal of Visual Languages & Computing, 13*(3), 259–290. https://doi.org/10.1006/jvlc.2002.0237

Imran, M., Rashid, M., & Shafi, I. (2018). Lopez Dahab based elliptic crypto processor (ECP) over GF(2^163) for low-area applications on FPGA. In *2018 International Conference on Engineering and Emerging Technologies (ICEET)* (pp. 1–6). IEEE. https://doi.org/10.1109/ICEET1.2018.8338645

Institute of Electrical and Electronics Engineers. (2008). *IEEE standard for cryptographic protection of data on block-oriented storage devices* (IEEE Std 1619-2007). https://doi.org/10.1109/IEEESTD.2008.4493450

Institute of Electrical and Electronics Engineers. (2019). *IEEE standard for cryptographic protection of data on block-oriented storage devices* (IEEE Std 1619-2018). https://doi.org/10.1109/IEEESTD.2019.8637988

Itoh, T., & Tsujii, S. (1988). A fast algorithm for computing multiplicative inverses in GF(2^m) using normal bases. *Information and Computation, 78*(3), 171–177. https://doi.org/10.1016/0890-5401(88)90024-7

Kalyuga, S., Ayres, P., Chandler, P., & Sweller, J. (2003). The expertise reversal effect. *Educational Psychologist, 38*(1), 23–31. https://doi.org/10.1207/S15326985EP3801_4

Käsper, E., & Schwabe, P. (2009). Faster and timing-attack resistant AES-GCM. In *Cryptographic Hardware and Embedded Systems (CHES 2009)* (Lecture Notes in Computer Science, Vol. 5747, pp. 1–17). Springer. https://doi.org/10.1007/978-3-642-04138-9_1

Kestin, G., Miller, K., Klales, A., Milbourne, T., & Ponti, G. (2025). AI tutoring outperforms in-class active learning: An RCT introducing a novel research-based design in an authentic educational setting. *Scientific Reports, 15*, Article 17458. https://doi.org/10.1038/s41598-025-97652-6

Koblitz, N. (1987). Elliptic curve cryptosystems. *Mathematics of Computation, 48*(177), 203–209. https://doi.org/10.1090/S0025-5718-1987-0866109-5

Koç, Ç. K., & Acar, T. (1998). Montgomery multiplication in GF(2^k). *Designs, Codes and Cryptography, 14*(1), 57–69. https://doi.org/10.1023/A:1008208521515

Kocher, P. C. (1996). Timing attacks on implementations of Diffie-Hellman, RSA, DSS, and other systems. In *Advances in Cryptology (CRYPTO '96)* (Lecture Notes in Computer Science, Vol. 1109, pp. 104–113). Springer. https://doi.org/10.1007/3-540-68697-5_9

Kuhail, M. A., Alturki, N., Alramlawi, S., & Alhejori, K. (2023). Interacting with educational chatbots: A systematic review. *Education and Information Technologies, 28*(1), 973–1018. https://doi.org/10.1007/s10639-022-11177-3

Kumari, R., Purohit, G., & Karmakar, A. (2025). *Efficient hardware implementation of modular multiplier over GF(2^m) on FPGA* (arXiv:2506.09464) [Preprint]. arXiv. https://arxiv.org/abs/2506.09464

Lee, Y. K., Sakiyama, K., Batina, L., & Verbauwhede, I. (2008). Elliptic-curve-based security processor for RFID. *IEEE Transactions on Computers, 57*(11), 1514–1527. https://doi.org/10.1109/TC.2008.148

Lewis, P., Perez, E., Piktus, A., Petroni, F., Karpukhin, V., Goyal, N., Küttler, H., Lewis, M., Yih, W., Rocktäschel, T., Riedel, S., & Kiela, D. (2020). *Retrieval-augmented generation for knowledge-intensive NLP tasks* (arXiv:2005.11401) [Preprint]. arXiv. https://arxiv.org/abs/2005.11401

Lidl, R., & Niederreiter, H. (1994). *Introduction to finite fields and their applications* (Rev. ed.). Cambridge University Press. https://doi.org/10.1017/CBO9781139172769

Lidl, R., & Niederreiter, H. (1996). *Finite fields* (2nd ed., Encyclopedia of Mathematics and Its Applications, Vol. 20). Cambridge University Press. https://doi.org/10.1017/CBO9780511525926

Liu, R., Zenke, C., Liu, C., Holmes, A., Thornton, P., & Malan, D. J. (2024). Teaching CS50 with AI: Leveraging generative artificial intelligence in computer science education. In *Proceedings of the 55th ACM Technical Symposium on Computer Science Education (SIGCSE 2024)* (pp. 750–756). ACM. https://doi.org/10.1145/3626252.3630938

Liu, Z., Liu, D., Zou, X., Lin, H., & Cheng, J. (2014). Design of an elliptic curve cryptography processor for RFID tag chips. *Sensors, 14*(10), 17883–17904. https://doi.org/10.3390/s141017883

López, J., & Dahab, R. (1999a). Improved algorithms for elliptic curve arithmetic in GF(2^n). In *Selected Areas in Cryptography (SAC '98)* (Lecture Notes in Computer Science, Vol. 1556, pp. 201–212). Springer. https://doi.org/10.1007/3-540-48892-8_16

López, J., & Dahab, R. (1999b). Fast multiplication on elliptic curves over GF(2^m) without precomputation. In *Cryptographic Hardware and Embedded Systems (CHES '99)* (Lecture Notes in Computer Science, Vol. 1717, pp. 316–327). Springer. https://doi.org/10.1007/3-540-48059-5_27

Ma, J., Tao, J., Mayo, J., Shene, C.-K., Keranen, M., & Wang, C. (2016). AESvisual: A visualization tool for the AES cipher. In *Proceedings of the 2016 ACM Conference on Innovation and Technology in Computer Science Education (ITiCSE '16)* (pp. 230–235). ACM. https://doi.org/10.1145/2899415.2899425

Mastrovito, E. D. (1989). VLSI designs for multiplication over finite fields GF(2^m). In *Applied Algebra, Algebraic Algorithms and Error-Correcting Codes (AAECC-6)* (Lecture Notes in Computer Science, Vol. 357, pp. 297–309). Springer. https://doi.org/10.1007/3-540-51083-4_67

MathWorks. (2026). *gf: Create Galois field array* [Software documentation, Communications Toolbox]. Retrieved November 29, 2026, from https://www.mathworks.com/help/comm/ref/gf.html

McEliece, R. J. (1978). *A public-key cryptosystem based on algebraic coding theory* (DSN Progress Report 42-44, pp. 114–116). Jet Propulsion Laboratory. https://ipnpr.jpl.nasa.gov/progress_report/42-44/44N.html

McGrew, D. A., & Viega, J. (2004). The security and performance of the Galois/Counter Mode (GCM) of operation. In *Progress in Cryptology (INDOCRYPT 2004)* (Lecture Notes in Computer Science, Vol. 3348, pp. 343–355). Springer. https://doi.org/10.1007/978-3-540-30556-9_27

Menezes, A. J., van Oorschot, P. C., & Vanstone, S. A. (1996). *Handbook of applied cryptography*. CRC Press. https://doi.org/10.1201/9781439821916

Miller, V. S. (1986). Use of elliptic curves in cryptography. In *Advances in Cryptology (CRYPTO '85)* (Lecture Notes in Computer Science, Vol. 218, pp. 417–426). Springer. https://doi.org/10.1007/3-540-39799-X_31

MiniWebtool. (2026). *Ring and field calculator* [Web application]. Retrieved November 29, 2026, from https://miniwebtool.com/ring-and-field-calculator/

Mullen, G. L., & Panario, D. (2013). *Handbook of finite fields*. Chapman and Hall/CRC. https://doi.org/10.1201/b15006

Naps, T. L., Rößling, G., Almstrum, V., Dann, W., Fleischer, R., Hundhausen, C., Korhonen, A., Malmi, L., McNally, M., Rodger, S., & Velázquez-Iturbide, J. Á. (2002). Exploring the role of visualization and engagement in computer science education. In *Working Group Reports from ITiCSE on Innovation and Technology in Computer Science Education* (pp. 131–152). ACM. https://doi.org/10.1145/960568.782998

National Institute of Standards and Technology. (2001). *Advanced Encryption Standard (AES)* (Federal Information Processing Standards Publication 197). https://doi.org/10.6028/NIST.FIPS.197

National Institute of Standards and Technology. (2013). *Digital Signature Standard (DSS)* (Federal Information Processing Standards Publication 186-4). https://doi.org/10.6028/NIST.FIPS.186-4

National Institute of Standards and Technology. (2023a). *Advanced Encryption Standard (AES)* (Federal Information Processing Standards Publication 197, updated). https://doi.org/10.6028/NIST.FIPS.197-upd1

National Institute of Standards and Technology. (2023b). *Digital Signature Standard (DSS)* (Federal Information Processing Standards Publication 186-5). https://doi.org/10.6028/NIST.FIPS.186-5

Okonkwo, C. W., & Ade-Ibijola, A. (2021). Chatbots applications in education: A systematic review. *Computers and Education: Artificial Intelligence, 2*, Article 100033. https://doi.org/10.1016/j.caeai.2021.100033

Paar, C., & Pelzl, J. (2010). *Understanding cryptography: A textbook for students and practitioners*. Springer. https://doi.org/10.1007/978-3-642-04101-3

Paar, C., Pelzl, J., & Güneysu, T. (2024). *Understanding cryptography: From established symmetric and asymmetric ciphers to post-quantum algorithms* (2nd ed.). Springer. https://doi.org/10.1007/978-3-662-69007-9

Petit, C., & Quisquater, J.-J. (2012). On polynomial systems arising from a Weil descent. In *Advances in Cryptology (ASIACRYPT 2012)* (Lecture Notes in Computer Science, Vol. 7658, pp. 451–466). Springer. https://doi.org/10.1007/978-3-642-34961-4_28

Rabin, M. O. (1980). Probabilistic algorithms in finite fields. *SIAM Journal on Computing, 9*(2), 273–280. https://doi.org/10.1137/0209024

Reed, I. S., & Solomon, G. (1960). Polynomial codes over certain finite fields. *Journal of the Society for Industrial and Applied Mathematics, 8*(2), 300–304. https://doi.org/10.1137/0108018

Roediger, H. L., & Karpicke, J. D. (2006). Test-enhanced learning: Taking memory tests improves long-term retention. *Psychological Science, 17*(3), 249–255. https://doi.org/10.1111/j.1467-9280.2006.01693.x

Rogaway, P. (2004). Efficient instantiations of tweakable blockciphers and refinements to modes OCB and PMAC. In *Advances in Cryptology (ASIACRYPT 2004)* (Lecture Notes in Computer Science, Vol. 3329, pp. 16–31). Springer. https://doi.org/10.1007/978-3-540-30539-2_2

The Sage Developers. (2026). *SageMath, the Sage Mathematics Software System* [Computer software]. Retrieved November 29, 2026, from https://www.sagemath.org/

Sailer, M., & Homner, L. (2020). The gamification of learning: A meta-analysis. *Educational Psychology Review, 32*(1), 77–112. https://doi.org/10.1007/s10648-019-09498-w

Schroeppel, R., Orman, H., O'Malley, S., & Spatscheck, O. (1995). Fast key exchange with elliptic curve systems. In *Advances in Cryptology (CRYPTO '95)* (Lecture Notes in Computer Science, Vol. 963, pp. 43–56). Springer. https://doi.org/10.1007/3-540-44750-4_4

Shor, P. W. (1997). Polynomial-time algorithms for prime factorization and discrete logarithms on a quantum computer. *SIAM Journal on Computing, 26*(5), 1484–1509. https://doi.org/10.1137/S0097539795293172

Shoup, V. (2008). *A computational introduction to number theory and algebra* (2nd ed.). Cambridge University Press. https://doi.org/10.1017/CBO9780511814549

Stallings, W. (2020). *Cryptography and network security: Principles and practice* (8th ed.). Pearson.

Sweller, J., & Cooper, G. A. (1985). The use of worked examples as a substitute for problem solving in learning algebra. *Cognition and Instruction, 2*(1), 59–89. https://doi.org/10.1207/s1532690xci0201_3

Tao, J., Ma, J., Keranen, M., Mayo, J., & Shene, C.-K. (2012). ECvisual: A visualization tool for elliptic curve based ciphers. In *Proceedings of the 43rd ACM Technical Symposium on Computer Science Education (SIGCSE '12)* (pp. 571–576). ACM. https://doi.org/10.1145/2157136.2157298

Tervo, R. (2013). *GF(2^m) calculator* [Web application]. ECE4253 Digital Communications, University of New Brunswick. Retrieved November 29, 2026, from https://www.ece.unb.ca/cgi-bin/tervo/calc2.pl

Wu, R., & Yu, Z. (2024). Do AI chatbots improve students learning outcomes? Evidence from a meta-analysis. *British Journal of Educational Technology, 55*(1), 10–33. https://doi.org/10.1111/bjet.13334

Xie, J., Meher, P. K., Sun, M., Li, Y., Zeng, B., & Mao, Z.-H. (2017). Efficient FPGA implementation of low-complexity systolic Karatsuba multiplier over GF(2^m) based on NIST polynomials. *IEEE Transactions on Circuits and Systems I: Regular Papers, 64*(7), 1815–1825. https://doi.org/10.1109/TCSI.2017.2677962

Yosri, N., Gavinsky, D., & Maslov, D. (2025). *Asymptotic yet practical optimization of quantum circuits implementing GF(2^m) multiplication and division operations* (arXiv:2511.20618) [Preprint]. arXiv. https://arxiv.org/abs/2511.20618

---

## Appendix A: Annotated Bibliography (Core Sources)

Each entry follows the ARS bibliography format. "Read" records what was actually examined. Method weaknesses are assessed only where the text was read, per the ARS rule that method-level critique needs the text.

**Stallings, W. (2020).** *Cryptography and network security* (8th ed.).
- **Relevance:** The course textbook, which defines the required operations and the Table 4.7 Extended Euclid layout.
- **Key findings:** It presents $GF(2^m)$ in polynomial basis with Shift-and-XOR multiplication and EEA inversion, alongside AES, XTS-AES, ECC, and GCM.
- **Methodology:** Textbook.
- **Quality:** Grade A for course alignment.
- **Method weaknesses:** not assessed (read scope: course chapters in `Guidelines/`; not a study).
- **Contribution:** It is the reference the platform's traces reproduce.

**Chen, L., et al. (2023).** NIST SP 800-186.
- **Relevance:** RQ2, the status of binary ECC.
- **Key findings:** "Although the specifications for elliptic curves over binary fields are included, these curves are now deprecated." They "may be removed from a subsequent revision … to facilitate interoperability and simplify elliptic curve standards."
- **Methodology:** Normative standard.
- **Quality:** Grade A for normative claims.
- **Method weaknesses:** not applicable (standard).
- **Contribution:** It forces binary ECC to be presented as legacy (G3).

**Alagic, G., et al. (2025).** NIST IR 8545.
- **Relevance:** RQ2, post-quantum cryptography.
- **Key findings:** HQC was selected for standardization in the fourth round; Classic McEliece and BIKE were not.
- **Methodology:** Standards status report.
- **Quality:** Grade A for normative status. One public appeal disputes a performance table about Classic McEliece, which is not used in this review.
- **Method weaknesses:** not assessed (read scope: announcement and metadata).
- **Contribution:** It provides the current motivation for binary polynomial arithmetic.

**Aguilar-Melchor, C., et al. (2018, 2024).**
- **Relevance:** RQ2, how HQC uses binary arithmetic.
- **Key findings:** HQC's framework rests on random quasi-cyclic codes (2018), and its decoder uses concatenated Reed–Muller and Reed–Solomon codes (2024).
- **Methodology:** Cryptographic design papers.
- **Quality:** Grade A (tier_1 journals).
- **Method weaknesses:** not assessed (read scope: metadata).
- **Contribution:** It links $GF(2^8)$ arithmetic to post-quantum cryptography.

**Hankerson, D., López Hernandez, J., & Menezes, A. (2000).**
- **Relevance:** RQ1.
- **Key findings:** A study of software implementations of the NIST binary curves, including fast reduction for the NIST moduli.
- **Methodology:** Implementation benchmarks.
- **Quality:** Grade A.
- **Method weaknesses:** not assessed (read scope: abstract_only).
- **Contribution:** It is the basis of word-level reduction, used by the platform's linear-time reduction of long inputs.

**Gao, S., & Panario, D. (1997).**
- **Relevance:** RQ1, irreducibility testing.
- **Key findings:** A variant of Rabin's test improves its cost estimate by a $\log n$ factor, and the paper analyzes the probability that a polynomial has no small-degree factor.
- **Methodology:** Algorithm analysis.
- **Quality:** Grade A.
- **Method weaknesses:** not assessed (read scope: abstract_only).
- **Contribution:** It underpins the Modulus explorer's gcd checkpoints.

**Petit, C., & Quisquater, J.-J. (2012)** and **Galbraith, S. D., & Gaudry, P. (2016).**
- **Relevance:** RQ2, the security of binary ECC.
- **Key findings:** Petit and Quisquater conjecture low complexity for Weil-descent systems; Galbraith and Gaudry critically review the complexity claims of summation-polynomial methods.
- **Methodology:** Cryptanalysis and survey.
- **Quality:** Grade A.
- **Method weaknesses:** not assessed (read scope: abstract_only).
- **Contribution:** These two form contradiction pair CP-001.

**Ma, J., et al. (2016).** AESvisual.
- **Relevance:** RQ4, the closest comparable platform.
- **Key findings:** Demo and practice modes for AES, with $GF(2^8)$ operation details. Negative comments said it "did not explain the multiplication and addition over $GF(2^8)$." The authors conclude that the "$GF(2^8)$ arithmetic presentation requires improvement."
- **Methodology:** Classroom survey (12 questions and 11 write-in comments).
- **Quality:** Grade B–C (Level VI; COI: developer-evaluated).
- **Method weaknesses** (case study / tool evaluation; read: full text, searched):
  - checked, found: sample and instrument, self-report outcome. Checked, none found: control group. Not checked: statistical analysis.
  - A single-course self-report survey would overstate effectiveness if respondents favor a tool their instructors built. [reader-inferred]
  - The authors describe "this small scale survey." [author-acknowledged, quote: "This small scale survey was used to determine if there was a difference between classroom and self-study"]
- **Contribution:** It provides direct evidence for Gap G1.

**Hundhausen, C. D., et al. (2002)** and **Naps, T. L., et al. (2002).**
- **Relevance:** RQ4.
- **Key findings:** How learners use a visualization matters more than what it shows (Hundhausen et al.). Visualization "is of little educational value unless it engages learners in an active learning activity," expressed as an engagement taxonomy (Naps et al.).
- **Methodology:** Meta-study (Level I) and working-group report (Level VII).
- **Quality:** Grade A and Grade B.
- **Method weaknesses:** not assessed (read scope: abstract_only).
- **Contribution:** They justify interactive traces and puzzles (G2).

**Kalyuga, S., et al. (2003).**
- **Relevance:** RQ4, the boundary condition on worked examples.
- **Key findings:** Techniques effective for novices "can lose their effectiveness and even have negative consequences" for experienced learners.
- **Methodology:** Theoretical review (Level VII).
- **Quality:** Grade B.
- **Method weaknesses:** not assessed (read scope: abstract_only).
- **Contribution:** Counter-evidence for Theme 6 (CP-005).

**Sailer, M., & Homner, L. (2020)** and **Hanus, M. D., & Fox, J. (2015).**
- **Relevance:** RQ4, gamification.
- **Key findings:** Small positive effects on cognitive (g = .49), motivational (g = .36), and behavioral (g = .25) outcomes, with only the cognitive effect stable in rigorous studies (Sailer & Homner). A gamified course showed less motivation, satisfaction, and empowerment over time (Hanus & Fox).
- **Methodology:** Meta-analysis (Level I) and longitudinal classroom study (Level III).
- **Quality:** Grade A and Grade B.
- **Method weaknesses:** not assessed (read scope: abstract_only).
- **Contribution:** Contradiction pair CP-002.

**Wu, R., & Yu, Z. (2024); Kestin, G., et al. (2025); Bastani, H., et al. (2025).**
- **Relevance:** RQ4, AI guidance.
- **Key findings:**
  - Wu and Yu: positive effects across 24 randomized studies.
  - Kestin et al.: an AI tutor beat in-class active learning in a randomized trial.
  - Bastani et al.: unrestricted GPT-4 raised practice grades but cut later unaided grades by 17%, and guardrails largely mitigated this.
- **Methodology:** Meta-analysis (Level I), randomized trial (Level II), and field experiment (Level II).
- **Quality:** Grade A.
- **Method weaknesses:** not assessed (read scope: abstract_only).
- **Contribution:** Contradiction pair CP-003, which shapes the Lab Guide's grounded, guiding design.

**Liu, R., et al. (2024).** CS50 AI.
- **Relevance:** RQ4.
- **Key findings:** Course-specific AI tools designed "to guide students toward solutions rather than offer them outright," deployed in 2023 to about 70 summer students, then thousands online, then several hundred on campus. Students reported feeling they had "a personal tutor."
- **Methodology:** Descriptive deployment report (Level VI).
- **Quality:** Grade B–C (COI: developer-evaluated).
- **Method weaknesses:** not assessed (read scope: abstract_only).
- **Contribution:** A model for a course-specific, guard-railed assistant.

**Paar, C., Pelzl, J., & Güneysu, T. (2024).**
- **Relevance:** RQ1–RQ2.
- **Key findings:** An updated engineering textbook that adds post-quantum cryptography.
- **Methodology:** Textbook.
- **Quality:** Grade A for currency.
- **Method weaknesses:** not applicable.
- **Contribution:** The most current textbook source.

---

## Appendix B: Literature Matrix

Themes: **T1** Foundations · **T2** Algorithms · **T3** Applications and standards status · **T4** Implementation security and hardware · **T5** Comparable platforms · **T6** Learning design · **T7** Gamification and AI guidance.
Symbols: ✓ supports the theme's main finding · ✗ provides counter-evidence · — not addressed.

Theme claims tested: **T1** $GF(2^m)$ is $GF(2)[x]$ modulo an irreducible $m(x)$ · **T2** optimized algorithms regroup Shift-and-XOR and reduction · **T3** binary-field arithmetic remains in current standards; binary ECC is deprecated for standardization reasons, not broken · **T4** data-dependent field arithmetic leaks timing; carry-free arithmetic suits small hardware · **T5** existing platforms trade scale against explanation · **T6** engagement, worked examples, and retrieval practice improve learning · **T7** gamification and AI guidance improve learning.

| Source | Year | Class | Level | Grade | T1 | T2 | T3 | T4 | T5 | T6 | T7 |
| :--- | :---: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| Abbas | 2026 | Software/platform | n/a | A (self-description) | — | — | — | — | subject | — | — |
| Aguilar-Melchor | 2018 | Peer-reviewed algorithm/theory | n/a | A | — | — | ✓ | — | — | — | — |
| Aguilar-Melchor | 2024 | Peer-reviewed algorithm/theory | n/a | A | — | — | ✓ | — | — | — | — |
| Alagic | 2025 | Standard/report | VII | A | — | — | ✓ | — | — | — | — |
| Atkinson | 2000 | Education review/meta-analysis | V | A | — | — | — | — | — | ✓ | — |
| Bastani | 2025 | Education experiment | II | A | — | — | — | — | — | — | ✗ |
| Batina | 2006 | Peer-reviewed algorithm/theory | n/a | A | — | — | — | ✓ | — | — | — |
| Ben-Or | 1981 | Peer-reviewed algorithm/theory | n/a | A | — | ✓ | — | — | — | — | — |
| Berlekamp | 1967 | Peer-reviewed algorithm/theory | n/a | A | — | ✓ | — | — | — | — | — |
| Cantor | 1981 | Peer-reviewed algorithm/theory | n/a | A | — | ✓ | — | — | — | — | — |
| Certicom Research | 2010 | Standard/report | VII | A | — | ✓ | ✓ | — | — | — | — |
| Chen | 2023 | Standard/report | VII | A | — | — | ✓ | — | — | — | — |
| Cohen | 2005 | Book/handbook | VII | A | — | — | ✓ | — | — | — | — |
| CrypTool Project | 2026 | Software/platform | n/a | A (self-description) | — | — | — | — | ✓ | — | — |
| Daemen | 2002 | Book/handbook | VII | A | — | — | ✓ | — | — | — | — |
| Daemen | 2020 | Book/handbook | VII | A | — | — | ✓ | — | — | — | — |
| Deterding | 2011 | Conceptual/working group | VII | B | — | — | — | — | — | — | ✓ |
| Dworkin | 2007 | Standard/report | VII | A | — | — | ✓ | — | — | — | — |
| Dworkin | 2010 | Standard/report | VII | A | — | — | ✓ | — | — | — | — |
| Galbraith | 2016 | Peer-reviewed algorithm/theory | n/a | A | — | — | ✓ | — | — | — | — |
| Gao | 1997 | Peer-reviewed algorithm/theory | n/a | A | — | ✓ | — | — | — | — | — |
| Gathen | 2013 | Book/handbook | VII | A | ✓ | ✓ | — | — | — | — | — |
| Gaudry, Hess | 2002 | Peer-reviewed algorithm/theory | n/a | A | — | — | ✓ | — | — | — | — |
| Guajardo | 2002 | Peer-reviewed algorithm/theory | n/a | A | — | ✓ | — | — | — | — | — |
| Gueron | 2010 | Peer-reviewed algorithm/theory | n/a | A | — | ✓ | — | ✓ | — | — | — |
| Halbutogullari | 2000 | Peer-reviewed algorithm/theory | n/a | A | — | ✓ | — | — | — | — | — |
| Hamari | 2014 | Education review/meta-analysis | V | B | — | — | — | — | — | — | ✓ |
| Hankerson | 2000 | Peer-reviewed algorithm/theory | n/a | A | — | ✓ | — | — | — | — | — |
| Hankerson | 2004 | Book/handbook | VII | A | — | ✓ | ✓ | — | — | — | — |
| Hanus | 2015 | Education experiment | III | B | — | — | — | — | — | — | ✗ |
| Hostetter | 2026 | Software/platform | n/a | A (self-description) | — | — | — | — | ✓ | — | — |
| Hundhausen | 2002 | Education review/meta-analysis | I | A | — | — | — | — | — | ✓ | — |
| IEEE | 2008 | Standard/report | VII | A | — | — | ✓ | — | — | — | — |
| IEEE | 2019 | Standard/report | VII | A | — | — | ✓ | — | — | — | — |
| Imran | 2018 | Peer-reviewed algorithm/theory | n/a | C | — | — | — | ✓ | — | — | — |
| Itoh | 1988 | Peer-reviewed algorithm/theory | n/a | A | — | ✓ | — | — | — | — | — |
| Kalyuga | 2003 | Conceptual/working group | VII | B | — | — | — | — | — | ✗ | — |
| Käsper | 2009 | Peer-reviewed algorithm/theory | n/a | A | — | — | — | ✓ | — | — | — |
| Kestin | 2025 | Education experiment | II | A | — | — | — | — | — | — | ✓ |
| Koblitz | 1987 | Peer-reviewed algorithm/theory | n/a | A | — | — | ✓ | — | — | — | — |
| Koç | 1998 | Peer-reviewed algorithm/theory | n/a | A | — | ✓ | — | — | — | — | — |
| Kocher | 1996 | Peer-reviewed algorithm/theory | n/a | A | — | — | — | ✓ | — | — | — |
| Kuhail | 2023 | Education review/meta-analysis | V | B | — | — | — | — | — | — | ✓ |
| Kumari | 2025 | Preprint | VI | C | — | ✓ | — | — | — | — | — |
| Lee | 2008 | Peer-reviewed algorithm/theory | n/a | A | — | — | — | ✓ | — | — | — |
| Lewis | 2020 | Preprint | VI | C | — | — | — | — | — | — | ✓ |
| Lidl | 1994 | Book/handbook | VII | A | ✓ | — | — | — | — | — | — |
| Lidl | 1996 | Book/handbook | VII | A | ✓ | — | — | — | — | — | — |
| Liu | 2014 | Peer-reviewed algorithm/theory | n/a | B | — | — | — | ✓ | — | — | — |
| Liu | 2024 | Tool/deployment report | VI | B–C | — | — | — | — | — | — | ✓ |
| López | 1999a | Peer-reviewed algorithm/theory | n/a | A | — | — | ✓ | — | — | — | — |
| López | 1999b | Peer-reviewed algorithm/theory | n/a | A | — | — | ✓ | — | — | — | — |
| Ma | 2016 | Tool/deployment report | VI | B–C | — | — | — | — | ✓ | ✓ | — |
| Mastrovito | 1989 | Peer-reviewed algorithm/theory | n/a | A | — | ✓ | — | — | — | — | — |
| MathWorks | 2026 | Software/platform | n/a | A (self-description) | — | — | — | — | ✓ | — | — |
| McEliece | 1978 | Standard/report | VII | A | — | — | ✓ | — | — | — | — |
| McGrew | 2004 | Peer-reviewed algorithm/theory | n/a | A | — | — | ✓ | — | — | — | — |
| Menezes | 1996 | Book/handbook | VII | A | ✓ | ✓ | — | — | — | — | — |
| Miller | 1986 | Peer-reviewed algorithm/theory | n/a | A | — | — | ✓ | — | — | — | — |
| MiniWebtool | 2026 | Software/platform | n/a | A (self-description) | — | — | — | — | ✓ | — | — |
| Mullen | 2013 | Book/handbook | VII | A | ✓ | — | — | — | — | — | — |
| Naps | 2002 | Conceptual/working group | VII | B | — | — | — | — | — | ✓ | — |
| NIST | 2001 | Standard/report | VII | A | ✓ | — | ✓ | — | — | — | — |
| NIST | 2013 | Standard/report | VII | A | — | ✓ | ✓ | — | — | — | — |
| NIST | 2023a | Standard/report | VII | A | — | — | ✓ | — | — | — | — |
| NIST | 2023b | Standard/report | VII | A | — | — | ✓ | — | — | — | — |
| Okonkwo | 2021 | Education review/meta-analysis | V | B | — | — | — | — | — | — | ✓ |
| Paar and Pelzl | 2010 | Book/handbook | VII | A | ✓ | ✓ | — | — | — | — | — |
| Paar | 2024 | Book/handbook | VII | A | ✓ | — | ✓ | — | — | — | — |
| Petit | 2012 | Peer-reviewed algorithm/theory | n/a | A | — | — | ✗ | — | — | — | — |
| Rabin | 1980 | Peer-reviewed algorithm/theory | n/a | A | — | ✓ | — | — | — | — | — |
| Reed | 1960 | Peer-reviewed algorithm/theory | n/a | A | — | — | ✓ | — | — | — | — |
| Roediger | 2006 | Education experiment | II | A | — | — | — | — | — | ✓ | — |
| Rogaway | 2004 | Peer-reviewed algorithm/theory | n/a | A | — | — | ✓ | — | — | — | — |
| Sage Developers | 2026 | Software/platform | n/a | A (self-description) | — | — | — | — | ✓ | — | — |
| Sailer | 2020 | Education review/meta-analysis | I | A | — | — | — | — | — | — | ✓ |
| Schroeppel | 1995 | Peer-reviewed algorithm/theory | n/a | A | — | ✓ | — | — | — | — | — |
| Shor | 1997 | Peer-reviewed algorithm/theory | n/a | A | — | — | ✓ | — | — | — | — |
| Shoup | 2008 | Book/handbook | VII | A | ✓ | — | — | — | — | — | — |
| Stallings | 2020 | Book/handbook | VII | A | ✓ | ✓ | ✓ | — | — | — | — |
| Sweller | 1985 | Education experiment | III | A | — | — | — | — | — | ✓ | — |
| Tao | 2012 | Tool/deployment report | VI | C | — | — | — | — | ✓ | — | — |
| Tervo | 2013 | Software/platform | n/a | A (self-description) | — | — | — | — | ✓ | — | — |
| Wu | 2024 | Education review/meta-analysis | I | A | — | — | — | — | — | — | ✓ |
| Xie | 2017 | Peer-reviewed algorithm/theory | n/a | A | — | ✓ | — | — | — | — | — |
| Yosri | 2025 | Preprint | VI | C | — | ✓ | — | — | — | — | — |
| **Totals** | | | | | **10✓ 0✗** | **23✓ 0✗** | **30✓ 1✗** | **7✓ 0✗** | **8✓ 0✗** | **6✓ 1✗** | **9✓ 2✗** |

---

## Appendix C: Verification Audit Trail

All 86 references were verified on November 29, 2026, following the ARS `source_verification_agent` tiers.

| Tier | Check | Result |
| :--- | :--- | :--- |
| Tier 1 | DOI resolved on Crossref; title similarity and first author compared | **73 of 73** DOIs resolve to the cited work with a matching first author. Three were flagged `DOI_MISMATCH` (Daemen & Rijmen, 2002; Deterding et al., 2011; Gao & Panario, 1997). Each is an artifact: the Crossref title omits the subtitle, or the checker's title parse ran into the venue. Manual comparison confirms the correct work. |
| Tier 0 | Exact title and first author on Semantic Scholar or OpenAlex | **73 of 73** found. 63 are exact matches. 6 differ only in capitalization, subtitle, or LaTeX in the title (`TITLE~`). 4 list individual authors where APA requires the corporate author NIST (`AUTHOR?`). |
| Tier 2 | arXiv API | **3 of 3** preprints confirmed (Kumari et al., 2025; Lewis et al., 2020; Yosri et al., 2025). |
| Tier 2 | Live page opened | **9 of 9** loaded: CrypTool-Online, the Finite Field Lab repository, `galois`, McEliece (1978) via the JPL index, MiniWebtool, SageMath, SEC 2, and the UNB calculator. MathWorks blocks scripts (HTTP 403) but was opened and quoted through a browser fetch (HTTP 200). |
| Tier 2 | Web search, for sources without a DOI or URL | **1 of 1** confirmed: Stallings (2020), 8th edition, via the Pearson catalog. |
| Supplement | Volume numbers not in Crossref | LNCS 7658 for ASIACRYPT 2012 (Petit & Quisquater, 2012) was confirmed through the Springer and IACR proceedings records. |
| Result | Fabricated, unresolvable, or "difficult to verify" references | **0.** The Iron Rule "gray zone = fail" was applied, and the two unverifiable platforms were excluded (Section 2.3). |

**Claim checks.** Each specific claim was compared with the source:
- **Full text, quoted:** SP 800-186 (binary-curve deprecation and its rationale) and AESvisual (student comments, the authors' conclusion, the "small scale survey").
- **Live page:** MATLAB's $m \le 16$, MiniWebtool's $p \le 31$ and $k \le 6$, the UNB calculator's degree-8 list, the `galois` field range, and the CrypTool-Online features.
- **Abstract:**
  - CS50: the deployment figures and quotes.
  - Bastani et al.: +48% / +127% / −17%, and the guardrail effect.
  - Kestin et al.: the RCT result.
  - Sailer and Homner: g = .49 / .36 / .25.
  - Wu and Yu: 24 randomized studies.
  - Kuhail et al. (36 papers) and Okonkwo and Ade-Ibijola (53 articles).
  - Kalyuga et al.: the reversal quote.
  - Naps et al.: the engagement quote.
- **Abstract-level summary:** Hanus and Fox, Gao and Panario, Galbraith and Gaudry, Gaudry et al., Hundhausen et al., Petit and Quisquater, and Hankerson et al. (2000).

**Corrections made during the review**, relative to earlier drafts of this document:
1. A broken PlanetCalc link was removed.
2. MiniWebtool's description was corrected: it does show working, up to $GF(2^6)$.
3. Missing authors were added to two inherited citations (Imran et al., 2018; Liu et al., 2014).
4. Claims about Hankerson et al. (2000), Gao and Panario (1997), Galbraith and Gaudry (2016), and Hundhausen et al. (2002) were narrowed to what those sources support.
5. Sailer and Homner's effect sizes were corrected from a misreported search summary to the abstract's figures.
6. Two references that the new synthesis had stopped citing were cited again (Cohen & Frey, 2005; Gaudry et al., 2002).
7. Theme source counts were recomputed from the literature matrix instead of estimated.

**Citation integrity check.** A script cross-checked every in-text citation against the reference list. All 86 references are cited in the body, and every parenthetical citation resolves to a reference. In Section 4, each citation carries the ARS two-layer marker `<!--ref:slug-->`: 149 markers, invisible when rendered.

**Read-scope statement.** Bibliographic verification confirms that a source exists and is cited correctly; it does not mean every page was read. Read scope is recorded per source in Appendix A. The team should read the key sources before presenting specific findings as their own reading.
